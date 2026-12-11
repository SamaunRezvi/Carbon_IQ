// Builds the map around each survey site that the plot twin draws its surroundings from.
//
// For every site it cuts one north-up grid, 10 m to a pixel, covering the surveyed plots plus a
// margin, from three open datasets read straight from their cloud-optimised files:
//   - land cover: ESA WorldCover 2021 v200, 10 m (CC BY 4.0)
//   - colour: a Sentinel-2 L2A true-colour image from the 2020-21 dry season, the season after
//     the survey (Copernicus Sentinel data, free and open)
//   - height: Copernicus DEM GLO-30 (surface model, 30 m)
// Output: apps/web/public/twin/sites/<slug>/{image.webp,cover.png,height.png} and
// apps/web/src/data/site-maps.json with the grid of each site and where every layer came from.
//
// Usage: node scripts/fetch-site-maps.mjs [site ...]

import { mkdir, readFile, writeFile } from "node:fs/promises";
import { Buffer } from "node:buffer";
import { URL, fileURLToPath } from "node:url";
import { fromUrl } from "geotiff";
import proj4 from "proj4";
import sharp from "sharp";

const ROOT = new URL("../", import.meta.url);
const PLOTS = new URL("apps/web/src/data/plots.json", ROOT);
const OUT_DIR = new URL("apps/web/public/twin/sites/", ROOT);
const META = new URL("apps/web/src/data/site-maps.json", ROOT);

const PIXEL = 10; // metres
const MARGIN = 900; // metres beyond the outermost plot; the scene reaches about 700 m
const SEASON = "2020-11-01T00:00:00Z/2021-03-31T23:59:59Z";
const STAC = "https://earth-search.aws.element84.com/v1/search";
const WORLDCOVER = (tile) =>
  `https://esa-worldcover.s3.eu-central-1.amazonaws.com/v200/2021/map/ESA_WorldCover_10m_2021_v200_${tile}_Map.tif`;
const DEM = (lat, lon) => {
  const name = `Copernicus_DSM_COG_10_N${String(lat).padStart(2, "0")}_00_E${String(lon).padStart(3, "0")}_00_DEM`;
  return `https://copernicus-dem-30m.s3.amazonaws.com/${name}/${name}.tif`;
};

const slugOf = (site) => site.toLowerCase().replace(/[^a-z0-9]+/g, "-");

/** The grid for one site: north-up, equal steps in latitude and longitude, about 10 m each. */
function gridFor(points) {
  const lats = points.map((p) => p[1]);
  const lons = points.map((p) => p[0]);
  const mid = (Math.min(...lats) + Math.max(...lats)) / 2;
  const dLat = PIXEL / 111_320;
  const dLon = PIXEL / (111_320 * Math.cos((mid * Math.PI) / 180));
  const south = Math.min(...lats) - (MARGIN / PIXEL) * dLat;
  const north = Math.max(...lats) + (MARGIN / PIXEL) * dLat;
  const west = Math.min(...lons) - (MARGIN / PIXEL) * dLon;
  const east = Math.max(...lons) + (MARGIN / PIXEL) * dLon;
  const width = Math.ceil((east - west) / dLon);
  const height = Math.ceil((north - south) / dLat);
  return {
    west,
    north,
    south: north - height * dLat,
    east: west + width * dLon,
    width,
    height,
    dLat,
    dLon,
  };
}

/** Centre of output pixel (i, j) in longitude and latitude. */
const lonLat = (g, i, j) => [g.west + (i + 0.5) * g.dLon, g.north - (j + 0.5) * g.dLat];

/**
 * Reads the part of a GeoTIFF that covers the grid and returns a sampler in the file's own
 * coordinates, or null when the file does not overlap the grid.
 */
async function windowOf(url, corners, band = null) {
  const tiff = await fromUrl(url);
  const image = await tiff.getImage();
  const [ox, oy] = image.getOrigin();
  const [rx, ry] = image.getResolution();
  const w = image.getWidth();
  const h = image.getHeight();
  const xs = corners.map((c) => (c[0] - ox) / rx);
  const ys = corners.map((c) => (c[1] - oy) / ry);
  const x0 = Math.max(0, Math.floor(Math.min(...xs)) - 2);
  const y0 = Math.max(0, Math.floor(Math.min(...ys)) - 2);
  const x1 = Math.min(w, Math.ceil(Math.max(...xs)) + 2);
  const y1 = Math.min(h, Math.ceil(Math.max(...ys)) + 2);
  if (x1 <= x0 || y1 <= y0) return null;
  const data = await image.readRasters({
    window: [x0, y0, x1, y1],
    interleave: true,
    ...(band === null ? {} : { samples: [band] }),
  });
  const bands = band === null ? image.getSamplesPerPixel() : 1;
  const ww = x1 - x0;
  const hh = y1 - y0;
  const at = (px, py, b) => data[(py * ww + px) * bands + b];
  return {
    bands,
    /** Nearest value, or undefined outside the window. */
    nearest(x, y, b = 0) {
      const px = Math.floor((x - ox) / rx) - x0;
      const py = Math.floor((y - oy) / ry) - y0;
      if (px < 0 || py < 0 || px >= ww || py >= hh) return undefined;
      return at(px, py, b);
    },
    /** Bilinear value, or undefined outside the window. */
    bilinear(x, y, b = 0) {
      const fx = (x - ox) / rx - 0.5 - x0;
      const fy = (y - oy) / ry - 0.5 - y0;
      const px = Math.floor(fx);
      const py = Math.floor(fy);
      if (px < 0 || py < 0 || px + 1 >= ww || py + 1 >= hh) return undefined;
      const tx = fx - px;
      const ty = fy - py;
      const a = at(px, py, b) * (1 - tx) + at(px + 1, py, b) * tx;
      const c = at(px, py + 1, b) * (1 - tx) + at(px + 1, py + 1, b) * tx;
      return a * (1 - ty) + c * ty;
    },
  };
}

const cornersOf = (g) => [
  [g.west, g.north],
  [g.east, g.north],
  [g.west, g.south],
  [g.east, g.south],
];

/** WorldCover class codes (10 tree cover ... 95 mangroves, 100 moss), one byte per pixel. */
async function landCover(g) {
  const tiles = new Set();
  for (const [lon, lat] of cornersOf(g)) {
    const la = Math.floor(lat / 3) * 3;
    const lo = Math.floor(lon / 3) * 3;
    tiles.add(`N${String(la).padStart(2, "0")}E${String(lo).padStart(3, "0")}`);
  }
  const windows = [];
  for (const tile of tiles) {
    const win = await windowOf(WORLDCOVER(tile), cornersOf(g));
    if (win !== null) windows.push(win);
  }
  const out = new Uint8Array(g.width * g.height);
  for (let j = 0; j < g.height; j += 1) {
    for (let i = 0; i < g.width; i += 1) {
      const [lon, lat] = lonLat(g, i, j);
      for (const win of windows) {
        const v = win.nearest(lon, lat);
        if (v !== undefined) {
          out[j * g.width + i] = v;
          break;
        }
      }
    }
  }
  return { data: out, tiles: [...tiles] };
}

/** Surface height in metres from Copernicus GLO-30, clamped to 0..255 for one byte. */
async function surface(g) {
  const tiles = new Set();
  for (const [lon, lat] of cornersOf(g)) tiles.add(`${Math.floor(lat)},${Math.floor(lon)}`);
  const windows = [];
  const used = [];
  for (const key of tiles) {
    const [lat, lon] = key.split(",").map(Number);
    try {
      const win = await windowOf(DEM(lat, lon), cornersOf(g));
      if (win !== null) {
        windows.push(win);
        used.push(DEM(lat, lon).split("/").pop());
      }
    } catch {
      // Tiles over open sea do not exist; the sea is height 0.
    }
  }
  const out = new Uint8Array(g.width * g.height);
  for (let j = 0; j < g.height; j += 1) {
    for (let i = 0; i < g.width; i += 1) {
      const [lon, lat] = lonLat(g, i, j);
      let v = 0;
      for (const win of windows) {
        const s = win.bilinear(lon, lat);
        if (s !== undefined) {
          v = s;
          break;
        }
      }
      out[j * g.width + i] = Math.max(0, Math.min(255, Math.round(v)));
    }
  }
  return { data: out, tiles: used };
}

/** Least cloudy Sentinel-2 scenes of the season that touch the grid, clearest first. */
async function scenes(g) {
  const response = await globalThis.fetch(STAC, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      collections: ["sentinel-2-l2a"],
      bbox: [g.west, g.south, g.east, g.north],
      datetime: SEASON,
      query: { "eo:cloud_cover": { lt: 15 } },
      sortby: [{ field: "properties.eo:cloud_cover", direction: "asc" }],
      limit: 12,
    }),
  });
  if (!response.ok) throw new Error(`STAC search failed: ${String(response.status)}`);
  const body = await response.json();
  return body.features;
}

/**
 * True colour from the clearest scenes. Each pixel takes the first scene that has data there, so
 * a site split across two scene tiles is filled from both.
 */
async function colour(g) {
  const items = await scenes(g);
  const out = new Uint8Array(g.width * g.height * 3);
  const filled = new Uint8Array(g.width * g.height);
  const used = [];
  let left = g.width * g.height;
  for (const item of items) {
    if (left === 0) break;
    const epsg = item.properties["proj:epsg"] ?? item.properties["proj:code"]?.split(":")[1];
    const utm = `+proj=utm +zone=${String(Number(epsg) % 100)} +datum=WGS84 +units=m +no_defs`;
    const toUtm = proj4("EPSG:4326", utm);
    const corners = cornersOf(g).map((c) => toUtm.forward(c));
    const win = await windowOf(item.assets.visual.href, corners);
    if (win === null) continue;
    let gained = 0;
    for (let j = 0; j < g.height; j += 1) {
      for (let i = 0; i < g.width; i += 1) {
        const k = j * g.width + i;
        if (filled[k] === 1) continue;
        const [x, y] = toUtm.forward(lonLat(g, i, j));
        const r = win.bilinear(x, y, 0);
        const gg = win.bilinear(x, y, 1);
        const b = win.bilinear(x, y, 2);
        if (r === undefined || r + gg + b < 3) continue;
        out[k * 3] = Math.round(r);
        out[k * 3 + 1] = Math.round(gg);
        out[k * 3 + 2] = Math.round(b);
        filled[k] = 1;
        gained += 1;
      }
    }
    if (gained > 0) {
      left -= gained;
      used.push({
        id: item.id,
        date: item.properties.datetime.slice(0, 10),
        cloudCover: Number(item.properties["eo:cloud_cover"].toFixed(2)),
        share: Number((gained / (g.width * g.height)).toFixed(3)),
      });
    }
  }
  return { data: out, scenes: used, missing: left };
}

async function main() {
  const wanted = new Set(process.argv.slice(2));
  const plots = JSON.parse(await readFile(PLOTS, "utf8"));
  const bySite = new Map();
  for (const f of plots.features) {
    const list = bySite.get(f.properties.site) ?? [];
    list.push(f.geometry.coordinates);
    bySite.set(f.properties.site, list);
  }
  let meta = { sites: {} };
  try {
    meta = JSON.parse(await readFile(META, "utf8"));
  } catch {
    // First run.
  }
  for (const [site, points] of bySite) {
    if (wanted.size > 0 && !wanted.has(site)) continue;
    const g = gridFor(points);
    const slug = slugOf(site);
    console.log(`${site}: ${String(g.width)} x ${String(g.height)} pixels`);
    const cover = await landCover(g);
    const height = await surface(g);
    const image = await colour(g);
    if (image.missing > g.width * g.height * 0.02)
      console.warn(`  ${String(image.missing)} pixels have no clear image`);
    const dir = new URL(`${slug}/`, OUT_DIR);
    await mkdir(dir, { recursive: true });
    const raw = (channels) => ({ raw: { width: g.width, height: g.height, channels } });
    const file = (name) => fileURLToPath(new URL(name, dir));
    await sharp(Buffer.from(image.data), raw(3)).webp({ quality: 82 }).toFile(file("image.webp"));
    await sharp(Buffer.from(cover.data), raw(1))
      .png({ compressionLevel: 9 })
      .toFile(file("cover.png"));
    await sharp(Buffer.from(height.data), raw(1))
      .png({ compressionLevel: 9 })
      .toFile(file("height.png"));
    meta.sites[site] = {
      slug,
      west: g.west,
      north: g.north,
      east: g.east,
      south: g.south,
      width: g.width,
      height: g.height,
      pixelMetres: PIXEL,
      cover: { dataset: "ESA WorldCover 10 m 2021 v200", tiles: cover.tiles },
      surface: { dataset: "Copernicus DEM GLO-30", tiles: height.tiles },
      image: { dataset: "Sentinel-2 L2A true colour", scenes: image.scenes },
    };
    console.log(`  scenes: ${image.scenes.map((s) => `${s.id} (${s.date})`).join(", ")}`);
  }
  meta.sources = [
    {
      layer: "Land cover",
      title: "ESA WorldCover 10 m 2021 v200",
      attribution:
        "Copyright ESA WorldCover project 2021 / Contains modified Copernicus Sentinel data (2021) processed by ESA WorldCover consortium",
      licence: "CC BY 4.0",
      url: "https://esa-worldcover.org/",
    },
    {
      layer: "Image",
      title: "Sentinel-2 L2A true colour",
      attribution: "Contains modified Copernicus Sentinel data 2020-2021",
      licence: "Copernicus open data licence",
      url: "https://registry.opendata.aws/sentinel-2-l2a-cogs/",
    },
    {
      layer: "Height",
      title: "Copernicus DEM GLO-30",
      attribution:
        "Copyright DLR e.V. 2010-2014 and Copyright Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA",
      licence: "Copernicus DEM GLO-30 public licence",
      url: "https://registry.opendata.aws/copernicus-dem/",
    },
  ];
  meta.retrievedAt = new Date().toISOString().slice(0, 10);
  const sorted = Object.fromEntries(
    Object.entries(meta.sites).sort(([a], [b]) => a.localeCompare(b)),
  );
  await writeFile(META, `${JSON.stringify({ ...meta, sites: sorted }, null, 2)}\n`);
}

await main();
