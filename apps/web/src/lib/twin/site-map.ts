import maps from "../../data/site-maps.json";

/**
 * The map of a survey site that the twin builds its surroundings from: land cover, a satellite
 * image and surface height on one north-up grid, about 10 m to a pixel. Made by
 * scripts/fetch-site-maps.mjs from ESA WorldCover, Sentinel-2 and Copernicus DEM.
 */

export interface SiteGrid {
  readonly slug: string;
  readonly west: number;
  readonly north: number;
  readonly east: number;
  readonly south: number;
  readonly width: number;
  readonly height: number;
  readonly pixelMetres: number;
}

export interface SceneDate {
  readonly id: string;
  readonly date: string;
}

export interface SiteMap {
  readonly grid: SiteGrid;
  /** WorldCover class code per pixel, row by row from the north-west corner. */
  readonly cover: Uint8Array;
  /** Surface height in whole metres per pixel (tree tops included). */
  readonly surface: Uint8Array;
  /** Satellite colour, RGBA per pixel, as stored (sRGB). */
  readonly image: Uint8ClampedArray;
  readonly scenes: readonly SceneDate[];
}

interface MapEntry extends SiteGrid {
  readonly image: { readonly scenes: readonly SceneDate[] };
}

const ENTRIES = maps.sites as Readonly<Record<string, MapEntry>>;

export interface MapSource {
  readonly layer: string;
  readonly title: string;
  readonly attribution: string;
  readonly licence: string;
  readonly url: string;
}

export const MAP_SOURCES = maps.sources as readonly MapSource[];

/** Image dates used for a site, for the provenance note. */
export function sceneDates(site: string): readonly string[] {
  return [...new Set((ENTRIES[site]?.image.scenes ?? []).map((s) => s.date))];
}

export function hasSiteMap(site: string): boolean {
  return site in ENTRIES;
}

async function pixels(url: string): Promise<{ data: Uint8ClampedArray; width: number }> {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Map layer missing: ${url}`);
  // Values are data, not colours to be managed: read them exactly as stored.
  const bitmap = await createImageBitmap(await response.blob(), {
    colorSpaceConversion: "none",
    premultiplyAlpha: "none",
  });
  const canvas = new OffscreenCanvas(bitmap.width, bitmap.height);
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (ctx === null) throw new Error("No 2D canvas");
  ctx.drawImage(bitmap, 0, 0);
  bitmap.close();
  return { data: ctx.getImageData(0, 0, canvas.width, canvas.height).data, width: canvas.width };
}

const firstChannel = (rgba: Uint8ClampedArray): Uint8Array => {
  const out = new Uint8Array(rgba.length / 4);
  for (let i = 0; i < out.length; i += 1) out[i] = rgba[i * 4] ?? 0;
  return out;
};

/** Loads the map of a site, or null when the site has none. */
export async function loadSiteMap(site: string): Promise<SiteMap | null> {
  const entry = ENTRIES[site];
  if (entry === undefined) return null;
  const base = `/twin/sites/${entry.slug}`;
  const [cover, surface, image] = await Promise.all([
    pixels(`${base}/cover.png`),
    pixels(`${base}/height.png`),
    pixels(`${base}/image.webp`),
  ]);
  if (cover.width !== entry.width || image.width !== entry.width)
    throw new Error(`Map layers of ${site} do not match their grid`);
  return {
    grid: entry,
    cover: firstChannel(cover.data),
    surface: firstChannel(surface.data),
    image: image.data,
    scenes: entry.image.scenes,
  };
}
