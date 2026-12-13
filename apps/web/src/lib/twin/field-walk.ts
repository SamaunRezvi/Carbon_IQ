/**
 * The survey round of the field walk: the plot's plants in the order they were recorded, and
 * where a visitor on foot stands to read each one. Positions in the twin are drawn.
 */

export interface RoundStop {
  readonly kind: "tree" | "sapling";
  /** Position in the plot's own list of trees or saplings, from 0. */
  readonly index: number;
  /** T1, T2, ... for trees and S1, S2, ... for saplings, as in the records table. */
  readonly tag: string;
}

/** Trees first, then saplings, each in the order of the published sheet. */
export function surveyRound(trees: number, saplings: number): RoundStop[] {
  return [
    ...Array.from({ length: trees }, (_, i) => ({
      kind: "tree" as const,
      index: i,
      tag: `T${String(i + 1)}`,
    })),
    ...Array.from({ length: saplings }, (_, i) => ({
      kind: "sapling" as const,
      index: i,
      tag: `S${String(i + 1)}`,
    })),
  ];
}

/** How far from the stem's surface a surveyor stands to put a tape round it. */
export const STAND_OFF = 1.3;

/**
 * Where to stand to read a stem: on the side the visitor comes from, STAND_OFF from the bark.
 * If that spot is in deep water or another stem, the spot turns round the stem in steps until
 * one is clear; with none clear, the first is kept.
 */
export function standSpot(
  stem: { readonly x: number; readonly z: number; readonly radius: number },
  from: { readonly x: number; readonly z: number },
  clear: (x: number, z: number) => boolean,
): { x: number; z: number } {
  const towards = Math.atan2(from.z - stem.z, from.x - stem.x);
  const away = stem.radius + STAND_OFF;
  const at = (a: number): { x: number; z: number } => ({
    x: stem.x + Math.cos(a) * away,
    z: stem.z + Math.sin(a) * away,
  });
  for (let step = 0; step <= 6; step += 1) {
    for (const sign of step === 0 ? [1] : [1, -1]) {
      const spot = at(towards + sign * step * (Math.PI / 6));
      if (clear(spot.x, spot.z)) return spot;
    }
  }
  return at(towards);
}

/** One line on where the visitor stands, against the drawn plot rope. */
export function whereText(fromCentre: number, rope: number): string {
  if (fromCentre <= rope) {
    return `Inside the plot rope, ${fromCentre.toFixed(1)} m from the centre`;
  }
  return `Outside the plot rope, ${(fromCentre - rope).toFixed(1)} m beyond it`;
}
