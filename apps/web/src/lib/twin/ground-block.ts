import { BELOW_GROUND_EXAGGERATION } from "../cross-section";
import type { SoilProfile } from "../soil";
import { shadeRgb } from "../soil-shade";

/**
 * The ground block of the plot twin: the scene cut down to a square round the plot, with walls
 * that show the soil under it. The walls run to the 1 m the cores reach, drawn
 * BELOW_GROUND_EXAGGERATION times deeper, as in the cross-section.
 */

/** Depth the walls show, in cm: the bottom of the deepest cored layer. */
export const BLOCK_SOIL_CM = 100;

/** How deep the walls are drawn, in scene metres. */
export const BLOCK_WALL_DEPTH = (BLOCK_SOIL_CM / 100) * BELOW_GROUND_EXAGGERATION;

/** Room between the plot rope and the edge of the block, in metres. */
const MARGIN = 6;

/** Half the width of the block, from the radius of the plot rope. */
export function blockHalfWidth(ring: number): number {
  return Math.max(ring + MARGIN, 16);
}

/** One band of a wall: depths in cm, colour by bulk density, or null where nothing was kept. */
export interface Stratum {
  readonly top: number;
  readonly bottom: number;
  readonly colour: string | null;
}

/** The plot's soil layers as wall bands; empty when the plot has no core. */
export function strataOf(soil: SoilProfile | null | undefined): Stratum[] {
  if (soil === null || soil === undefined) return [];
  return soil.layers.map((l) => ({
    top: l.top,
    bottom: l.bottom,
    colour:
      l.sample === null
        ? null
        : `rgb(${shadeRgb(l.sample.bulkDensity, soil.bulkDensityRange).join(",")})`,
  }));
}

/** Plain wall colour where a layer has no kept sample, or the plot has no core. */
export const UNSAMPLED = "rgb(196,190,178)";

/**
 * The wall as bands from the surface down, as shares of the wall's height. Gaps in the core and
 * a plot without one come out as unsampled bands, so the wall is always whole.
 */
export function wallBands(strata: readonly Stratum[]): {
  readonly from: number;
  readonly to: number;
  readonly colour: string;
  readonly kept: boolean;
}[] {
  const bands: { from: number; to: number; colour: string; kept: boolean }[] = [];
  let depth = 0;
  const sorted = [...strata].sort((a, b) => a.top - b.top);
  for (const s of sorted) {
    const top = Math.max(s.top, depth);
    const bottom = Math.min(s.bottom, BLOCK_SOIL_CM);
    if (bottom <= top) continue;
    if (top > depth) {
      bands.push({ from: depth, to: top, colour: UNSAMPLED, kept: false });
    }
    bands.push({ from: top, to: bottom, colour: s.colour ?? UNSAMPLED, kept: s.colour !== null });
    depth = bottom;
  }
  if (depth < BLOCK_SOIL_CM) {
    bands.push({ from: depth, to: BLOCK_SOIL_CM, colour: UNSAMPLED, kept: false });
  }
  return bands.map((b) => ({ ...b, from: b.from / BLOCK_SOIL_CM, to: b.to / BLOCK_SOIL_CM }));
}
