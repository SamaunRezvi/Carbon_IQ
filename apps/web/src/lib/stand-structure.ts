import { PLOT_RADIUS, type TreeInput } from "./biomass";

/**
 * The structure of a plot's measured stems: counts, means and basal area, and how the stems
 * spread over height and diameter. Worked out directly from the measurements, with no model.
 */

export interface ClassSummary {
  readonly stems: number;
  /** Stems per hectare, from the circle the class was measured in. */
  readonly perHa: number;
  /** Means in cm and m; null with no stems. */
  readonly meanDbh: number | null;
  readonly meanHeight: number | null;
  readonly tallest: number | null;
  /** Cross-section area of the stems at breast height, pi D^2 / 4, in m2 per hectare. */
  readonly basalArea: number;
}

const mean = (values: readonly number[]): number | null =>
  values.length === 0 ? null : values.reduce((s, v) => s + v, 0) / values.length;

function summarise(stems: readonly TreeInput[], radius: number): ClassSummary {
  const perHectare = 10_000 / (Math.PI * radius * radius);
  const basal = stems.reduce((s, t) => s + (Math.PI * (t.dbh / 100) ** 2) / 4, 0);
  return {
    stems: stems.length,
    perHa: stems.length * perHectare,
    meanDbh: mean(stems.map((t) => t.dbh)),
    meanHeight: mean(stems.map((t) => t.height)),
    tallest: stems.length === 0 ? null : Math.max(...stems.map((t) => t.height)),
    basalArea: basal * perHectare,
  };
}

export function standSummary(
  trees: readonly TreeInput[],
  saplings: readonly TreeInput[],
): { readonly trees: ClassSummary; readonly saplings: ClassSummary } {
  return {
    trees: summarise(trees, PLOT_RADIUS.tree),
    saplings: summarise(saplings, PLOT_RADIUS.sapling),
  };
}

export interface Bin {
  /** Lower edge, included, and upper edge, left out. */
  readonly from: number;
  readonly to: number;
  readonly trees: number;
  readonly saplings: number;
}

/**
 * Counts of trees and saplings in bins of one width from 0 up to the largest value. The two
 * classes were measured in circles of different size, so the counts are of stems measured, not
 * per hectare.
 */
export function structureBins(
  trees: readonly TreeInput[],
  saplings: readonly TreeInput[],
  field: "dbh" | "height",
  width: number,
): Bin[] {
  const all = [...trees, ...saplings].map((t) => t[field]);
  if (all.length === 0) return [];
  const count = Math.max(1, Math.floor(Math.max(...all) / width) + 1);
  const bins = Array.from({ length: count }, (_, i) => ({
    from: i * width,
    to: (i + 1) * width,
    trees: 0,
    saplings: 0,
  }));
  const put = (stems: readonly TreeInput[], key: "trees" | "saplings"): void => {
    for (const t of stems) {
      const bin = bins[Math.min(count - 1, Math.floor(t[field] / width))];
      if (bin !== undefined) bin[key] += 1;
    }
  };
  put(trees, "trees");
  put(saplings, "saplings");
  return bins;
}
