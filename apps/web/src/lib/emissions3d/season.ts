import type { WaterRegime } from "@carbon-iq/simulator/emissions";

/**
 * What the rice field looks like on a given day of the season. The water regimes follow their
 * definitions in the 2019 Refinement, Volume 4, Chapter 5, Table 5.12 notes; depths, the timing of
 * drainage and the growth of the plants are drawn, and the view says so.
 */

/** The Table 5.12 note for each regime, as published. */
export const REGIME_NOTE: Record<WaterRegime, string> = {
  continuous:
    "Fields have standing water throughout the rice growing season and may only dry out for harvest (end season drainage).",
  "single-drainage":
    "Fields have a single drainage event and period during the cropping season at any growth stage, in addition to the end season drainage.",
  "multiple-drainage":
    "Fields have more than one drainage event and period of time without flooded conditions during the cropping season, in addition to end season drainage, including alternate wetting and drying (AWD).",
  rainfed: "The water level may rise up to 50 cm during the cropping season.",
  "drought-prone": "Drought periods occur during every cropping season.",
  "deep-water":
    "Water level rises to more than 50 cm above the soil for a significant period of time during the cropping season.",
};

export const REGIME_WHERE =
  "2019 Refinement to the 2006 IPCC Guidelines, Volume 4, Chapter 5, notes to Table 5.12";

export type Ground = "flooded" | "drained" | "cracked";

export interface Water {
  /** Standing water above the soil, in metres; 0 when there is none. */
  readonly depth: number;
  readonly ground: Ground;
}

/** Shallow standing water in an irrigated field, drawn. */
const SHALLOW = 0.06;
/** The end-season drainage before harvest: drawn as the last tenth of the season. */
const HARVEST_DRAIN = 0.9;

const clamp01 = (t: number): number => Math.min(1, Math.max(0, Number.isFinite(t) ? t : 0));

/**
 * The water on the field at a point in the season, from 0 (planting) to 1 (harvest). Each regime
 * keeps to its published definition; the depths and dates within it are drawn.
 */
export function waterAt(regime: WaterRegime, season: number): Water {
  const t = clamp01(season);
  const drained: Water = { depth: 0, ground: "drained" };
  switch (regime) {
    case "continuous":
      return t < HARVEST_DRAIN ? { depth: SHALLOW, ground: "flooded" } : drained;
    case "single-drainage":
      if (t >= HARVEST_DRAIN) return drained;
      // One drainage period in mid season.
      return t >= 0.45 && t < 0.53 ? drained : { depth: SHALLOW, ground: "flooded" };
    case "multiple-drainage": {
      if (t >= HARVEST_DRAIN) return drained;
      if (t < 0.12 || t >= 0.84) return { depth: SHALLOW, ground: "flooded" };
      // Alternate wetting and drying: the water sinks into the soil, the field stands without
      // flooding for a while, then it is flooded again.
      const phase = ((t - 0.12) / 0.12) % 1;
      if (phase < 0.6) return { depth: SHALLOW * (1 - phase / 0.6), ground: "flooded" };
      if (phase < 0.85) return drained;
      return { depth: SHALLOW, ground: "flooded" };
    }
    case "rainfed": {
      if (t >= HARVEST_DRAIN) return drained;
      // Rising and falling with the rain, never above the 50 cm of the definition.
      const depth = 0.05 + 0.2 * (0.5 + 0.5 * Math.sin(t * Math.PI * 3 - Math.PI / 2));
      return { depth, ground: "flooded" };
    }
    case "drought-prone":
      if (t >= HARVEST_DRAIN) return { depth: 0, ground: "cracked" };
      if (t >= 0.35 && t < 0.6) return { depth: 0, ground: "cracked" };
      return { depth: 0.04, ground: "flooded" };
    case "deep-water": {
      // The flood rises past 50 cm early in the season, stays and falls before harvest.
      const rise = Math.min(1, t / 0.3);
      const fall = t > 0.75 ? (t - 0.75) / 0.25 : 0;
      return { depth: 0.3 + 0.7 * rise - 0.8 * fall, ground: "flooded" };
    }
  }
}

/** Plant height in metres above the soil, drawn: seedlings grow to about a metre by flowering. */
export function plantHeight(regime: WaterRegime, season: number): number {
  const t = clamp01(season);
  const grown = Math.min(1, t / 0.62);
  const height = 0.22 + 0.8 * (1 - (1 - grown) ** 2);
  if (regime !== "deep-water") return height;
  // Deep-water rice keeps its leaves above the flood.
  return Math.max(height, waterAt(regime, t).depth + 0.45);
}

/** How full the canopy is, 0 (bare seedlings) to 1 (closed), drawn. */
export function canopyCover(season: number): number {
  const t = clamp01(season);
  return Math.min(1, 0.15 + t * 1.6);
}

/** Leaf colour through the season, as linear RGB: fresh green, deep green, then gold. */
export function leafColour(season: number): [number, number, number] {
  const t = clamp01(season);
  const fresh: [number, number, number] = [0.2, 0.42, 0.08];
  const deep: [number, number, number] = [0.1, 0.27, 0.05];
  const gold: [number, number, number] = [0.5, 0.4, 0.1];
  const mix = (a: number[], b: number[], k: number): [number, number, number] => [
    (a[0] ?? 0) + ((b[0] ?? 0) - (a[0] ?? 0)) * k,
    (a[1] ?? 0) + ((b[1] ?? 0) - (a[1] ?? 0)) * k,
    (a[2] ?? 0) + ((b[2] ?? 0) - (a[2] ?? 0)) * k,
  ];
  if (t < 0.45) return mix(fresh, deep, t / 0.45);
  if (t < 0.75) return deep;
  return mix(deep, gold, Math.min(1, (t - 0.75) / 0.2));
}

/** Heads appear after about three fifths of the season and ripen to gold, drawn. */
export function headsShown(season: number): number {
  const t = clamp01(season);
  return Math.min(1, Math.max(0, (t - 0.6) / 0.08));
}

/**
 * Methane per hectare and day relative to the IPCC baseline field (continuously flooded, no
 * organic amendment), from the simulated emission. It is the product of the scaling factors the
 * simulator used, so it sets only how many bubbles are drawn.
 */
export function methaneRatio(
  tonnesCo2e: number,
  hectares: number,
  days: number,
  baselineKgPerHaDay: number,
  gwpCh4: number,
): number {
  if (![tonnesCo2e, hectares, days].every((n) => Number.isFinite(n) && n > 0)) return 0;
  const kgCh4PerHaDay = (tonnesCo2e * 1000) / gwpCh4 / hectares / days;
  return kgCh4PerHaDay / baselineKgPerHaDay;
}

/** The side of the field drawn, in metres: the entered area up to 4 ha. */
export const MAX_DRAWN_HA = 4;
export function fieldSide(hectares: number): number {
  const ha = Number.isFinite(hectares) ? Math.min(Math.max(hectares, 0.04), MAX_DRAWN_HA) : 1;
  return Math.sqrt(ha * 10_000);
}
