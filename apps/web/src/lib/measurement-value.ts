import { recalibrate, stratifiedSample, type MeasuredPlot } from "@carbon-iq/core";
import type { DashPlot } from "./dashboard-data";
import { report } from "./estimates";

/** One point on a site's curve: what measuring that many of its plots does to the bound. */
export interface MeasurementStep {
  readonly site: string;
  /** Plots of the site measured by the auditor and used to recalibrate. */
  readonly measured: number;
  /** Mean share of the estimate withheld by the recalibrated bound. */
  readonly haircut: number;
  /** Mean share of the site's other plots at or above the recalibrated bound. */
  readonly coverage: number;
}

/** Repeated draws per step, so one lucky or unlucky choice of plots does not set the curve. */
export const DRAWS = 40;
/** Plots always left unmeasured, so coverage is checked on plots the bound did not see. */
const HELD_BACK = 4;
const MOST_MEASURED = 24;

/**
 * Value of measurement (FR-30 panel 6), worked out with the platform's own rules on the
 * published survey: for each site, plots are chosen by stratified random sampling (FR-10), the
 * site's bound is recalibrated from them as the auditor's recalibration does (FR-09), and the
 * new bound is checked against the site's plots that were not chosen. Nothing is invented: the
 * measured values are the surveyed plots themselves.
 */
export function measurementValue(
  plots: readonly DashPlot[],
  level: number = report.level,
  draws: number = DRAWS,
): MeasurementStep[] {
  const steps: MeasurementStep[] = [];
  for (const row of report.sites) {
    if (row.quantile === null) continue;
    const cross = row.quantile;
    const site = plots.filter((p) => p.site === row.site);
    const most = Math.min(site.length - HELD_BACK, MOST_MEASURED);
    const candidates = site.map((p) => ({ id: p.id, stratum: p.position }));
    for (let k = 0; k <= most; k += 1) {
      let haircut = 0;
      let coverage = 0;
      for (let d = 0; d < draws; d += 1) {
        const chosen = new Set(stratifiedSample(candidates, k, d + 1).map((c) => c.id));
        const measured: MeasuredPlot[] = site
          .filter((p) => chosen.has(p.id))
          .map((p) => ({ plotId: p.id, point: p.point, observed: p.observed }));
        const q = k === 0 ? cross : recalibrate(cross, measured, level).after.quantile;
        const others = site.filter((p) => !chosen.has(p.id));
        haircut += 1 - Math.exp(-q);
        coverage +=
          others.filter((p) => p.observed >= p.point * Math.exp(-q)).length / others.length;
      }
      steps.push({
        site: row.site,
        measured: k,
        haircut: haircut / draws,
        coverage: coverage / draws,
      });
    }
  }
  return steps;
}
