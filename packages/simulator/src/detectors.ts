import { distanceKm } from "./geo.js";
import { looksOdd, trainPerSite, type Forest } from "./learned.js";
import type { Rng } from "./prng.js";
import { POSITIONS, REJECTING, type Detection, type Layer, type PlotRecord } from "./types.js";

/** Bangladesh bounding box. A plot outside it cannot be one of ours. */
export const BOUNDS = { latMin: 20.59, latMax: 26.64, lonMin: 88.01, lonMax: 92.68 } as const;
/** 15 trees of 150 cm diameter and 60 m height: no real subplot can exceed this index. */
export const MAX_INDEX = 15 * 150 ** 2 * 60;
const MAX_AGE_YEARS = 100;
/** Two records this close, with values this close, are the same plot submitted twice. */
const DUPLICATE_KM = 0.005;
const DUPLICATE_VALUE_SHARE = 0.05;
const MODEL_QUANTILE = 0.99;
const BATCH_P_VALUE = 0.01;
const BATCH_DRAWS = 1000;

export interface Context {
  readonly records: readonly PlotRecord[];
  /** Largest tolerated prediction error per site, from the other sites only. */
  readonly modelLimit: ReadonlyMap<string, number>;
  /** Survey dates seen per site. */
  readonly windows: ReadonlyMap<string, readonly [string, string]>;
  /** Farthest a genuine plot lies from its nearest neighbour at the same site. */
  readonly neighbourLimitKm: number;
  /** Per site, an isolation forest trained on the records of the other sites. */
  readonly learned: ReadonlyMap<string, Forest>;
}

export const residual = (r: Pick<PlotRecord, "observed" | "point">): number =>
  Math.log1p(r.observed) - Math.log1p(r.point);

function quantile(sorted: readonly number[], q: number): number {
  const position = (sorted.length - 1) * q;
  const low = sorted[Math.floor(position)] ?? Number.NaN;
  const high = sorted[Math.ceil(position)] ?? Number.NaN;
  return low + (high - low) * (position - Math.floor(position));
}

function nearestSameSite(record: PlotRecord, others: readonly PlotRecord[]): number {
  let best = Number.POSITIVE_INFINITY;
  for (const other of others) {
    if (other.site !== record.site || other.id === record.id) continue;
    best = Math.min(best, distanceKm(record.lat, record.lon, other.lat, other.lon));
  }
  return best;
}

/** Everything the detectors need, derived only from the registered records. */
export function buildContext(records: readonly PlotRecord[]): Context {
  const sites = [...new Set(records.map((r) => r.site))];
  const modelLimit = new Map<string, number>();
  const windows = new Map<string, readonly [string, string]>();
  for (const site of sites) {
    const outside = records
      .filter((r) => r.site !== site)
      .map((r) => Math.abs(residual(r)))
      .sort((a, b) => a - b);
    modelLimit.set(site, quantile(outside, MODEL_QUANTILE));
    const dates = records
      .filter((r) => r.site === site)
      .map((r) => r.surveyedAt)
      .sort();
    windows.set(site, [dates[0] ?? "", dates[dates.length - 1] ?? ""]);
  }
  const gaps = records.map((r) => nearestSameSite(r, records)).filter((d) => Number.isFinite(d));
  return {
    records,
    modelLimit,
    windows,
    neighbourLimitKm: gaps.length === 0 ? 0 : Math.max(...gaps) * 1.25,
    learned: trainPerSite(records),
  };
}

function schemaFails(r: PlotRecord): boolean {
  const finite = [r.lat, r.lon, r.age, r.observed].every(Number.isFinite);
  if (!finite || r.site.trim() === "" || Number.isNaN(Date.parse(r.surveyedAt))) return true;
  return (
    r.lat < BOUNDS.latMin ||
    r.lat > BOUNDS.latMax ||
    r.lon < BOUNDS.lonMin ||
    r.lon > BOUNDS.lonMax ||
    r.age <= 0 ||
    r.age > MAX_AGE_YEARS ||
    r.observed <= 0 ||
    r.observed > MAX_INDEX ||
    !(POSITIONS as readonly string[]).includes(r.position)
  );
}

function isDuplicate(r: PlotRecord, others: readonly PlotRecord[]): boolean {
  return others.some(
    (o) =>
      o.id === r.id ||
      (distanceKm(r.lat, r.lon, o.lat, o.lon) <= DUPLICATE_KM &&
        Math.abs(Math.log(r.observed / o.observed)) <= DUPLICATE_VALUE_SHARE),
  );
}

function outsideWindow(r: PlotRecord, ctx: Context): boolean {
  const window = ctx.windows.get(r.site);
  return window !== undefined && (r.surveyedAt < window[0] || r.surveyedAt > window[1]);
}

function verdictOf(layers: readonly Layer[]): Detection {
  if (layers.length === 0) return { verdict: "pass", layers };
  return { verdict: layers.some((l) => REJECTING.has(l)) ? "reject" : "review", layers };
}

/**
 * Run one submitted record through every layer. `others` are the records it is compared with,
 * which excludes the record itself when it is a changed copy of one already registered.
 */
export function detectRecord(
  submission: PlotRecord,
  ctx: Context,
  others: readonly PlotRecord[],
): Detection {
  if (schemaFails(submission)) return verdictOf(["schema"]);
  const layers: Layer[] = [];
  if (isDuplicate(submission, others)) layers.push("duplicate");
  if (outsideWindow(submission, ctx)) layers.push("window");
  const limit = ctx.modelLimit.get(submission.site);
  if (limit !== undefined && Math.abs(residual(submission)) > limit) layers.push("model");
  if (looksOdd(ctx.learned.get(submission.site), submission, others)) layers.push("learned");
  const gap = nearestSameSite(submission, others);
  if (Number.isFinite(gap) && gap > ctx.neighbourLimitKm) layers.push("spatial");
  return verdictOf(layers);
}

/**
 * Batch check for selective reporting: is the mean prediction error of these plots higher than
 * that of random batches of the same size, each taken from one other site? Drawing within a
 * site keeps the site-wide bias in the comparison, which a mixed draw would hide.
 */
export function detectBatch(batch: readonly PlotRecord[], ctx: Context, rng: Rng): Detection {
  const site = batch[0]?.site;
  if (site === undefined) return { verdict: "pass", layers: [] };
  const bySite = new Map<string, number[]>();
  for (const r of ctx.records) {
    if (r.site !== site) bySite.set(r.site, [...(bySite.get(r.site) ?? []), residual(r)]);
  }
  const pools = [...bySite.values()].filter((p) => p.length >= batch.length);
  if (pools.length === 0) return { verdict: "pass", layers: [] };
  const mean = (values: readonly number[]): number =>
    values.reduce((a, b) => a + b, 0) / values.length;
  const observed = mean(batch.map(residual));
  let atLeast = 0;
  for (let i = 0; i < BATCH_DRAWS; i++) {
    if (mean(rng.sample(rng.pick(pools), batch.length)) >= observed) atLeast++;
  }
  return atLeast / BATCH_DRAWS < BATCH_P_VALUE
    ? { verdict: "review", layers: ["batch"] }
    : { verdict: "pass", layers: [] };
}
