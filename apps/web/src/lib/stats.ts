export function quantile(sorted: readonly number[], q: number): number {
  if (sorted.length === 0) return Number.NaN;
  const position = (sorted.length - 1) * q;
  const lower = Math.floor(position);
  const upper = Math.ceil(position);
  const low = sorted[lower] ?? Number.NaN;
  const high = sorted[upper] ?? Number.NaN;
  return low + (high - low) * (position - lower);
}

export function median(values: readonly number[]): number {
  return quantile(
    [...values].sort((a, b) => a - b),
    0.5,
  );
}

export interface BoxStats {
  /** Lowest and highest value within 1.5 interquartile ranges of the box. */
  readonly whiskers: readonly [number, number];
  readonly q1: number;
  readonly median: number;
  readonly q3: number;
  readonly outliers: readonly number[];
}

/** Tukey box plot statistics. */
export function boxStats(values: readonly number[]): BoxStats {
  const sorted = [...values].sort((a, b) => a - b);
  const q1 = quantile(sorted, 0.25);
  const q3 = quantile(sorted, 0.75);
  const reach = 1.5 * (q3 - q1);
  const inside = sorted.filter((v) => v >= q1 - reach && v <= q3 + reach);
  return {
    whiskers: [inside[0] ?? q1, inside[inside.length - 1] ?? q3],
    q1,
    median: quantile(sorted, 0.5),
    q3,
    outliers: sorted.filter((v) => v < q1 - reach || v > q3 + reach),
  };
}

export interface Histogram {
  /** Start of each bin, plus the end of the last one. */
  readonly edges: readonly number[];
  readonly counts: readonly number[];
}

/** Equal-width histogram. The maximum value falls in the last bin. */
export function histogram(values: readonly number[], bins: number): Histogram {
  if (values.length === 0 || bins < 1) return { edges: [], counts: [] };
  const min = Math.min(...values);
  const max = Math.max(...values);
  const width = (max - min) / bins || 1;
  const counts = Array.from({ length: bins }, () => 0);
  for (const v of values) {
    const bin = Math.min(bins - 1, Math.floor((v - min) / width));
    counts[bin] = (counts[bin] ?? 0) + 1;
  }
  return { edges: Array.from({ length: bins + 1 }, (_, i) => min + i * width), counts };
}
