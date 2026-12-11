import { DomainError } from "./errors.js";

/** Linear-interpolated quantile, the same rule numpy uses by default. */
export function quantile(values: readonly number[], q: number): number {
  if (values.length === 0)
    throw new DomainError("INVALID_INPUT", "No values to take a quantile of.");
  const sorted = [...values].sort((a, b) => a - b);
  const position = (sorted.length - 1) * Math.min(1, Math.max(0, q));
  const low = sorted[Math.floor(position)] ?? Number.NaN;
  const high = sorted[Math.ceil(position)] ?? Number.NaN;
  return low + (high - low) * (position - Math.floor(position));
}

/**
 * One-sided split-conformal quantile with the finite-sample correction used in the research
 * scripts: the ceil((n + 1) * level) / n quantile of the residuals, never below zero.
 */
export function conformalQuantile(residuals: readonly number[], level: number): number {
  const n = residuals.length;
  return Math.max(quantile(residuals, Math.min(1, Math.ceil((n + 1) * level) / n)), 0);
}

/** Below this many measured plots the conformal quantile is just the largest residual. */
export function minimumForOwnBound(level: number): number {
  let n = 1;
  while (Math.ceil((n + 1) * level) >= n) n += 1;
  return n;
}

export interface MeasuredPlot {
  readonly plotId: string;
  /** The model's point estimate for the plot. */
  readonly point: number;
  /** The auditor's own measurement, in the same unit. */
  readonly observed: number;
}

export interface SiteFit {
  readonly quantile: number;
  /** Share of the point estimate withheld by the bound. */
  readonly haircut: number;
  /** Share of the measured plots at or above the bound, or null with none measured. */
  readonly coverage: number | null;
  readonly plots: number;
}

/** Residual on the log scale: positive when the model overestimates the plot. */
export const residual = (p: MeasuredPlot): number => Math.log(p.point) - Math.log(p.observed);

function fit(q: number, measured: readonly MeasuredPlot[]): SiteFit {
  const held = measured.filter((p) => p.observed >= p.point * Math.exp(-q)).length;
  return {
    quantile: q,
    haircut: 1 - Math.exp(-q),
    coverage: measured.length === 0 ? null : held / measured.length,
    plots: measured.length,
  };
}

/**
 * Recalibrates a site's bound from the auditor's measured plots (FR-09).
 *
 * With enough measured plots the site gets its own conformal quantile. With fewer, the site
 * residuals can widen the cross-site bound but never narrow it, so a handful of lucky plots
 * cannot raise the credit.
 */
export function recalibrate(
  crossSiteQuantile: number,
  measured: readonly MeasuredPlot[],
  level: number,
): { before: SiteFit; after: SiteFit } {
  if (!(level > 0 && level < 1)) throw new DomainError("INVALID_INPUT", "Level must be in (0, 1).");
  for (const p of measured) {
    if (!(p.point > 0 && p.observed > 0)) {
      throw new DomainError("INVALID_INPUT", `Plot ${p.plotId} needs positive values.`);
    }
  }
  const before = fit(crossSiteQuantile, measured);
  if (measured.length === 0) return { before, after: before };
  const own = conformalQuantile(measured.map(residual), level);
  const q = measured.length >= minimumForOwnBound(level) ? own : Math.max(own, crossSiteQuantile);
  return { before, after: fit(q, measured) };
}

/** Small seeded generator so a sample can be drawn again from its seed. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface Candidate {
  readonly id: string;
  /** Stratum, for example tidal position and age class. */
  readonly stratum: string;
}

/**
 * Stratified random choice of plots to measure (FR-10). Each stratum gets a share in
 * proportion to its size, at least one where possible, and the draw repeats for a seed.
 */
export function stratifiedSample(
  candidates: readonly Candidate[],
  count: number,
  seed: number,
): Candidate[] {
  const n = Math.min(Math.max(0, Math.floor(count)), candidates.length);
  if (n === 0) return [];
  const random = mulberry32(seed);
  const strata = new Map<string, Candidate[]>();
  for (const c of [...candidates].sort((a, b) => a.id.localeCompare(b.id))) {
    strata.set(c.stratum, [...(strata.get(c.stratum) ?? []), c]);
  }
  const keys = [...strata.keys()].sort();
  const quota = new Map(keys.map((k) => [k, 0]));
  // Largest remainder allocation, then one each to empty strata while room remains.
  const exact = keys.map((k) => ({ k, v: ((strata.get(k)?.length ?? 0) * n) / candidates.length }));
  let given = 0;
  for (const { k, v } of exact) {
    quota.set(k, Math.floor(v));
    given += Math.floor(v);
  }
  for (const { k } of [...exact].sort((a, b) => (b.v % 1) - (a.v % 1) || a.k.localeCompare(b.k))) {
    if (given >= n) break;
    quota.set(k, (quota.get(k) ?? 0) + 1);
    given += 1;
  }
  const chosen: Candidate[] = [];
  for (const k of keys) {
    const pool = [...(strata.get(k) ?? [])];
    for (let i = pool.length - 1; i > 0; i -= 1) {
      const j = Math.floor(random() * (i + 1));
      const a = pool[i];
      const b = pool[j];
      if (a !== undefined && b !== undefined) {
        pool[i] = b;
        pool[j] = a;
      }
    }
    chosen.push(...pool.slice(0, quota.get(k) ?? 0));
  }
  return chosen;
}
