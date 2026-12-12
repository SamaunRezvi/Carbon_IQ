/**
 * How many trees the twin draws round a plot. These are the only numbers to change to make the
 * drawn forest denser or thinner; none of these trees was measured.
 *
 * - TREE_DENSITY multiplies the number of stems on each square metre. 1 keeps the spacing each
 *   site's look sets; 1.5 draws half as many trees again. Stems then stand closer by the square
 *   root of it.
 * - TREE_COUNTS caps how many trees each layer may draw: "full" on desktops, "light" on phones
 *   and small laptops. Where the ground has room for fewer, fewer are drawn. Raise a cap together
 *   with TREE_DENSITY, or the cap stops the forest growing.
 *
 * Each tree costs drawing time, so check the twin still runs smoothly on a phone after raising
 * either.
 */
export const TREE_DENSITY = 1.5;

export const TREE_COUNTS = {
  /** The stand on the mapped mangrove and woodland. */
  stand: { full: 6750, light: 2250 },
  /** Young trees and bushes under the stand, before each site's understorey share. */
  understorey: { full: 4800, light: 1500 },
  /** Trees on the land beyond the forest: round homesteads, along field bunds, on grassland. */
  land: { full: 2250, light: 750 },
} as const;

/** Least distance between stems for a layer, at the density above. */
export function spacingFor(spacing: number): number {
  return spacing / Math.sqrt(TREE_DENSITY);
}
