import { distanceKm } from "./geo.js";
import { Rng } from "./prng.js";
import type { PlotRecord } from "./types.js";

/**
 * A learned detector for submitted plot records: an isolation forest trained on honest records.
 * It sees how far a record lies from the model's estimate, from its nearest neighbours at the same
 * site, and from the site as a whole, and flags records that are easy to isolate from the rest.
 * It is trained only on records from other sites, as the model limit is, so its false alarm rate
 * on a site is measured on data it never saw.
 */

/** Subplots of one plot lie metres apart and are alike, so the two nearest say most about a record. */
const NEIGHBOURS = 2;
const MIN_PEERS = 5;
const TREES = 100;
const SAMPLE = 128;
/** Share of honest training records allowed to score above the threshold. Set before any attack was run. */
export const LEARNED_TAIL = 0.01;

/** Features of one record against the registered records of its own site. */
export function featuresOf(r: PlotRecord, registered: readonly PlotRecord[]): number[] | null {
  const peers = registered.filter((p) => p.site === r.site && p.id !== r.id);
  if (peers.length < MIN_PEERS) return null;
  const value = Math.log1p(r.observed);
  const logs = peers.map((p) => Math.log1p(p.observed));
  const mean = logs.reduce((a, b) => a + b, 0) / logs.length;
  const sd = Math.sqrt(logs.reduce((a, b) => a + (b - mean) ** 2, 0) / logs.length);
  const near = peers
    .map((p) => ({ p, d: distanceKm(r.lat, r.lon, p.lat, p.lon) }))
    .sort((a, b) => a.d - b.d)
    .slice(0, NEIGHBOURS);
  const local = near.reduce((a, n) => a + Math.log1p(n.p.observed), 0) / near.length;
  const spread = Math.max(sd, 0.05);
  return [value - local, value - Math.log1p(r.point), (value - mean) / spread];
}

interface Node {
  readonly size: number;
  readonly feature?: number;
  readonly cut?: number;
  readonly left?: Node;
  readonly right?: Node;
}

const EULER = 0.5772156649;
const expected = (n: number): number =>
  n > 2 ? 2 * (Math.log(n - 1) + EULER) - (2 * (n - 1)) / n : n === 2 ? 1 : 0;

function grow(rows: readonly number[][], depth: number, limit: number, rng: Rng): Node {
  if (depth >= limit || rows.length <= 1) return { size: rows.length };
  const dimensions = rows[0]?.length ?? 0;
  for (let attempt = 0; attempt < dimensions; attempt++) {
    const feature = rng.int(dimensions);
    const values = rows.map((r) => r[feature] ?? 0);
    const low = Math.min(...values);
    const high = Math.max(...values);
    if (high - low < 1e-9) continue;
    const cut = rng.between(low, high);
    return {
      size: rows.length,
      feature,
      cut,
      left: grow(
        rows.filter((r) => (r[feature] ?? 0) < cut),
        depth + 1,
        limit,
        rng,
      ),
      right: grow(
        rows.filter((r) => (r[feature] ?? 0) >= cut),
        depth + 1,
        limit,
        rng,
      ),
    };
  }
  return { size: rows.length };
}

function pathLength(node: Node, row: readonly number[], depth: number): number {
  if (node.feature === undefined || node.cut === undefined || !node.left || !node.right) {
    return depth + expected(node.size);
  }
  const next = (row[node.feature] ?? 0) < node.cut ? node.left : node.right;
  return pathLength(next, row, depth + 1);
}

export interface Forest {
  readonly trees: readonly Node[];
  readonly sample: number;
  /** Scores above this are flagged. */
  readonly threshold: number;
}

/** Anomaly score in 0 to 1; the nearer to 1, the easier the row is to isolate. */
export function score(forest: Pick<Forest, "trees" | "sample">, row: readonly number[]): number {
  const mean = forest.trees.reduce((a, t) => a + pathLength(t, row, 0), 0) / forest.trees.length;
  return 2 ** (-mean / expected(forest.sample));
}

export function train(rows: readonly number[][], seed: number): Forest | null {
  if (rows.length < 20) return null;
  const rng = new Rng(seed);
  const sample = Math.min(SAMPLE, rows.length);
  const limit = Math.ceil(Math.log2(sample));
  const trees = Array.from({ length: TREES }, () => grow(rng.sample(rows, sample), 0, limit, rng));
  const scores = rows.map((r) => score({ trees, sample }, r)).sort((a, b) => a - b);
  const threshold =
    scores[Math.min(scores.length - 1, Math.floor(scores.length * (1 - LEARNED_TAIL)))] ?? 1;
  return { trees, sample, threshold };
}

/** One forest per site, each trained on the records of the other sites only. */
export function trainPerSite(records: readonly PlotRecord[]): ReadonlyMap<string, Forest> {
  const forests = new Map<string, Forest>();
  const sites = [...new Set(records.map((r) => r.site))];
  sites.forEach((site, i) => {
    const rows = records
      .filter((r) => r.site !== site)
      .map((r) => featuresOf(r, records))
      .filter((f): f is number[] => f !== null);
    const forest = train(rows, 7000 + i);
    if (forest !== null) forests.set(site, forest);
  });
  return forests;
}

/** True when the record is easy to isolate from honest records of other sites. */
export function looksOdd(
  forest: Forest | undefined,
  r: PlotRecord,
  registered: readonly PlotRecord[],
): boolean {
  if (forest === undefined) return false;
  const row = featuresOf(r, registered);
  return row !== null && score(forest, row) > forest.threshold;
}
