import { fbm } from "./noise";
import type { SiteMap } from "./site-map";

/**
 * The ground around a plot, read from the map of its site at the plot's surveyed position.
 *
 * Land cover sets the level of each 10 m cell above the water line (open water lies below it,
 * mudflats just above it, mangroves on the higher mud, fields and villages on raised land), and
 * the levels are smoothed so shores slope instead of stepping. Inside and just around the plot
 * the level follows the recorded tidal position, since a 10 m cell is coarser than the plot.
 * North in the scene is real north; the sun stands in the southern sky, where it is in Bangladesh.
 */

/** WorldCover classes. */
const TREES = 10;
const SHRUB = 20;
const GRASS = 30;
const CROPS = 40;
const BUILT = 50;
const BARE = 60;
const WATER = 80;
const WETLAND = 90;
const MANGROVE = 95;

/** Ground level in metres above the water line, by land cover. */
const LEVEL: Readonly<Record<number, number>> = {
  [TREES]: 1.1,
  [SHRUB]: 0.9,
  [GRASS]: 0.9,
  [CROPS]: 0.85,
  [BUILT]: 1.2,
  [BARE]: 0.1,
  [WATER]: -1.8,
  [WETLAND]: 0.2,
  [MANGROVE]: 0.4,
};
/** Canopy height of the stand seen from afar, in metres. */
const CANOPY: Readonly<Record<number, number>> = { [MANGROVE]: 7, [TREES]: 9, [SHRUB]: 2 };

/** Half the side of the window read around the plot, in cells: enough for the far ground. */
const REACH = 100;

export interface MapGround {
  /** Scene angle of real north in the ground plane (x = cos, z = sin). */
  readonly north: number;
  /** Bearing of the sun, degrees clockwise from north. */
  readonly sunBearing: number;
  /** Scene angle towards the nearest open water, or away from the camera when none is near. */
  readonly seaward: number;
  readonly at: (x: number, z: number) => number;
  readonly grows: (x: number, z: number) => boolean;
  readonly grass: (x: number, z: number) => number;
  /** Satellite colour at a point, linear RGB written into out. */
  readonly colour: (x: number, z: number, out: [number, number, number]) => void;
  /** Height of the stand's canopy above the ground, for the far ground only. */
  readonly canopy: (x: number, z: number) => number;
  /** Share of the cell that is open water, 0 to 1. */
  readonly water: (x: number, z: number) => number;
  /** Share of the cell under a stand of trees, 0 to 1. */
  readonly forest: (x: number, z: number) => number;
  /** WorldCover class of the cell under a point. */
  readonly cover: (x: number, z: number) => number;
}

/** Land cover classes the scene places things by. */
export const COVER = {
  trees: TREES,
  shrub: SHRUB,
  grass: GRASS,
  crops: CROPS,
  built: BUILT,
  bare: BARE,
  water: WATER,
  wetland: WETLAND,
  mangrove: MANGROVE,
} as const;

const smooth = (a: number, b: number, v: number): number => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function blur(src: Float32Array, size: number, sigma: number): Float32Array {
  const radius = Math.ceil(sigma * 2.5);
  const kernel: number[] = [];
  let sum = 0;
  for (let k = -radius; k <= radius; k += 1) {
    const w = Math.exp(-(k * k) / (2 * sigma * sigma));
    kernel.push(w);
    sum += w;
  }
  const weights = kernel.map((w) => w / sum);
  const pass = (from: Float32Array, dx: number, dy: number): Float32Array => {
    const out = new Float32Array(from.length);
    for (let j = 0; j < size; j += 1) {
      for (let i = 0; i < size; i += 1) {
        let v = 0;
        for (let k = -radius; k <= radius; k += 1) {
          const ii = Math.min(size - 1, Math.max(0, i + k * dx));
          const jj = Math.min(size - 1, Math.max(0, j + k * dy));
          v += (from[jj * size + ii] ?? 0) * (weights[k + radius] ?? 0);
        }
        out[j * size + i] = v;
      }
    }
    return out;
  };
  return pass(pass(src, 1, 0), 0, 1);
}

const linear = (v: number): number => {
  const c = v / 255;
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
};

/**
 * Builds the ground for a plot at [longitude, latitude]. plotLevel is the level the recorded
 * tidal position gives the plot; ring is the plot radius in metres; sunAzimuth is the scene angle
 * of the sun in the sky photograph, which fixes how the map is turned.
 */
export function mapGround(
  map: SiteMap,
  location: readonly [number, number],
  plotLevel: number,
  ring: number,
  sunAzimuth: number,
  site: {
    /** Join a plot that the map shows in open water to the nearest land by a strip of mud. */
    readonly joinLand?: boolean;
    /** Level of mapped mangrove, in metres above the water line, in place of the class level. */
    readonly standLevel?: number | null;
  } = {},
): MapGround {
  const joinLand = site.joinLand ?? false;
  const standLevel = site.standLevel ?? null;
  const g = map.grid;
  const dLon = (g.east - g.west) / g.width;
  const dLat = (g.north - g.south) / g.height;
  const [lon, lat] = location;
  const metresX = dLon * 111_320 * Math.cos((lat * Math.PI) / 180);
  const metresY = dLat * 111_320;
  const ci = (lon - g.west) / dLon - 0.5;
  const cj = (g.north - lat) / dLat - 0.5;
  const i0 = Math.round(ci) - REACH;
  const j0 = Math.round(cj) - REACH;
  const size = REACH * 2 + 1;

  const n = size * size;
  const cls = new Uint8Array(n);
  const level = new Float32Array(n);
  const grassy = new Float32Array(n);
  const wet = new Float32Array(n);
  const canopyRaw = new Float32Array(n);
  const wooded = new Float32Array(n);
  const hillRaw = new Float32Array(n);
  const rgb = new Float32Array(n * 3);
  for (let j = 0; j < size; j += 1) {
    const sj = Math.min(g.height - 1, Math.max(0, j0 + j));
    for (let i = 0; i < size; i += 1) {
      const si = Math.min(g.width - 1, Math.max(0, i0 + i));
      const s = sj * g.width + si;
      const k = j * size + i;
      const c = map.cover[s] ?? WATER;
      cls[k] = c;
      level[k] = c === MANGROVE && standLevel !== null ? standLevel : (LEVEL[c] ?? 0.4);
      grassy[k] = c === CROPS || c === GRASS || c === SHRUB || c === BUILT ? 1 : 0;
      wet[k] = c === WATER ? 1 : 0;
      canopyRaw[k] = CANOPY[c] ?? 0;
      wooded[k] = c === MANGROVE || c === TREES ? 1 : 0;
      // The surface model includes tree tops; only rises well above any canopy are hills.
      const surface = map.surface[s] ?? 0;
      hillRaw[k] = c === WATER || c === BARE || c === MANGROVE ? 0 : Math.max(0, surface - 14);
      rgb[k * 3] = linear(map.image[s * 4] ?? 0);
      rgb[k * 3 + 1] = linear(map.image[s * 4 + 1] ?? 0);
      rgb[k * 3 + 2] = linear(map.image[s * 4 + 2] ?? 0);
    }
  }
  const levels = blur(level, size, 1.6);
  const grassField = blur(grassy, size, 1);
  const waterField = blur(wet, size, 0.8);
  const canopyField = blur(canopyRaw, size, 1.2);
  const woodField = blur(wooded, size, 1.2);
  const hills = blur(hillRaw, size, 3);

  // Window cell of a point given in metres east and north of the plot.
  const cell = (east: number, north: number): [number, number] => [
    ci - i0 + east / metresX,
    cj - j0 - north / metresY,
  ];
  const bilinear = (field: Float32Array, fi: number, fj: number, stride = 1, offset = 0) => {
    const x = Math.min(size - 1.001, Math.max(0, fi));
    const y = Math.min(size - 1.001, Math.max(0, fj));
    const i = Math.floor(x);
    const j = Math.floor(y);
    const tx = x - i;
    const ty = y - j;
    const v = (ii: number, jj: number): number => field[(jj * size + ii) * stride + offset] ?? 0;
    return (
      (v(i, j) * (1 - tx) + v(i + 1, j) * tx) * (1 - ty) +
      (v(i, j + 1) * (1 - tx) + v(i + 1, j + 1) * tx) * ty
    );
  };
  const nearestClass = (fi: number, fj: number): number => {
    const i = Math.min(size - 1, Math.max(0, Math.round(fi)));
    const j = Math.min(size - 1, Math.max(0, Math.round(fj)));
    return cls[j * size + i] ?? WATER;
  };

  // Look towards the nearest open water when it is close, as long as the sun stays in the
  // southern sky behind the viewer (sun bearing 115 to 245 degrees).
  let best: { bearing: number; distance: number } | null = null;
  for (let b = 0; b < 360; b += 6) {
    const rad = (b * Math.PI) / 180;
    for (let d = ring + 10; d <= 600; d += 10) {
      const run = [0, 10, 20].every((extra) => {
        const [fi, fj] = cell(Math.sin(rad) * (d + extra), Math.cos(rad) * (d + extra));
        return nearestClass(fi, fj) === WATER;
      });
      if (run) {
        if (best === null || d < best.distance) best = { bearing: b, distance: d };
        break;
      }
    }
  }
  let sunBearing = 150;
  if (best !== null) {
    // The camera looks 137 degrees round from the sun (see viewAngle in scene.ts).
    const want = (((best.bearing - 137) % 360) + 360) % 360;
    sunBearing = Math.min(245, Math.max(115, want));
  }
  const north = sunAzimuth - (sunBearing * Math.PI) / 180;
  const sinN = Math.sin(north);
  const cosN = Math.cos(north);
  const toCell = (x: number, z: number): [number, number] =>
    cell(-x * sinN + z * cosN, x * cosN + z * sinN);
  const seaward =
    best === null
      ? north + ((sunBearing + 137) * Math.PI) / 180
      : north + (best.bearing * Math.PI) / 180;

  // A plot surveyed in the mangroves can sit in open water on the later map, where the shore has
  // eroded or the position is a few metres out. Then a strip of mud joins it to the nearest land
  // rather than leaving it a round island.
  let land: { angle: number; distance: number } | null = null;
  if (joinLand) {
    for (let b = 0; b < 360; b += 4) {
      const rad = (b * Math.PI) / 180;
      for (let d = 10; d <= 400; d += 5) {
        const solid = [0, 10].every((extra) => {
          const [fi, fj] = cell(Math.sin(rad) * (d + extra), Math.cos(rad) * (d + extra));
          return nearestClass(fi, fj) !== WATER;
        });
        if (solid) {
          if (land === null || d < land.distance) land = { angle: north + rad, distance: d };
          break;
        }
      }
    }
    if (land !== null && land.distance < ring + 20) land = null;
  }
  const plotShare = (x: number, z: number): number => {
    const disc = 1 - smooth(ring + 4, ring + 30, Math.hypot(x, z));
    if (land === null) return disc;
    const along = x * Math.cos(land.angle) + z * Math.sin(land.angle);
    const across = Math.abs(z * Math.cos(land.angle) - x * Math.sin(land.angle));
    const width = ring + 4 + (fbm(along * 0.04 + 3, 7, 3, 41) - 0.5) * 16;
    const strip =
      (1 - smooth(width, width + 22, across)) *
      smooth(-10, 0, along) *
      (1 - smooth(land.distance + 15, land.distance + 40, along));
    return Math.max(disc, strip);
  };

  const at = (x: number, z: number): number => {
    const [fi, fj] = toCell(x, z);
    const rolling = (fbm(x * 0.035 + 11, z * 0.035 + 23, 4, 1) - 0.5) * 0.16;
    const ripple = (fbm(x * 0.25, z * 0.25, 2, 4) - 0.5) * 0.08;
    const mapped = bilinear(levels, fi, fj) + bilinear(hills, fi, fj);
    const inPlot = plotShare(x, z);
    return mapped * (1 - inPlot) + plotLevel * inPlot + rolling + ripple;
  };
  return {
    north,
    sunBearing,
    seaward,
    at,
    grows(x, z) {
      const [fi, fj] = toCell(x, z);
      const c = nearestClass(fi, fj);
      const stand = c === MANGROVE || c === TREES || (land !== null && plotShare(x, z) > 0.6);
      return stand && at(x, z) > 0.12;
    },
    grass(x, z) {
      const [fi, fj] = toCell(x, z);
      return bilinear(grassField, fi, fj) * smooth(ring + 6, ring + 30, Math.hypot(x, z));
    },
    colour(x, z, out) {
      const [fi, fj] = toCell(x, z);
      out[0] = bilinear(rgb, fi, fj, 3, 0);
      out[1] = bilinear(rgb, fi, fj, 3, 1);
      out[2] = bilinear(rgb, fi, fj, 3, 2);
    },
    canopy(x, z) {
      const [fi, fj] = toCell(x, z);
      const bumps = 0.75 + fbm(x * 0.06 + 5, z * 0.06 + 9, 3, 7) * 0.5;
      return bilinear(canopyField, fi, fj) * bumps;
    },
    water(x, z) {
      const [fi, fj] = toCell(x, z);
      return bilinear(waterField, fi, fj);
    },
    cover(x, z) {
      const [fi, fj] = toCell(x, z);
      return nearestClass(fi, fj);
    },
    forest(x, z) {
      const [fi, fj] = toCell(x, z);
      return bilinear(woodField, fi, fj);
    },
  };
}
