import { stratifiedSample } from "@carbon-iq/core";
import { dashPlots } from "./dashboard-data";
import { report } from "./estimates";
import { measurementValue, type MeasurementStep } from "./measurement-value";
import { prototypeTonnes } from "./prototype-credit";

export interface SitePlan {
  readonly site: string;
  readonly plots: number;
  /** Share of plots the lower bound held for, with the site left out. */
  readonly coverageNow: number;
  readonly withheldNow: number;
  /** Fewest plots to measure so the recalibrated bound holds for the target share, twice in a row. */
  readonly measure: number | null;
  readonly coverageAfter: number | null;
  readonly withheldAfter: number | null;
  /** One stratified random choice of that many plots, as an auditor would draw it. */
  readonly which: readonly string[];
  /** Plots with measured stems that could then be offered. */
  readonly opens: number;
  /** Mean prototype credit per hectare of those plots at the recalibrated bound. */
  readonly creditPerHectare: number | null;
}

let kept: readonly MeasurementStep[] | null = null;
/** The repeated-draw simulation is the slow part, so it runs once per server instance. */
const steps = (): readonly MeasurementStep[] => (kept ??= measurementValue(dashPlots));

/**
 * For each site held out of sale, how many plots an auditor would have to measure before the
 * site's recalibrated lower bound holds for the target share of its other plots. Worked out
 * with the platform's own recalibration on the surveyed plots, by repeated stratified draws. A
 * step only counts when the next step also reaches the target, so one lucky draw does not open
 * a site. Null when the site's survey is too small to show it.
 */
export function unlockPlans(level: number = report.level): SitePlan[] {
  const all = steps();
  return report.sites
    .filter((s) => s.coverage < level)
    .map((s) => {
      const curve = all.filter((m) => m.site === s.site).sort((a, b) => a.measured - b.measured);
      const hit = curve.find((m, i) => {
        const next = curve[i + 1];
        return (
          m.measured > 0 && m.coverage >= level && next !== undefined && next.coverage >= level
        );
      });
      const site = dashPlots.filter((p) => p.site === s.site);
      const tonnes = site.flatMap((p) => {
        const t = prototypeTonnes(p.id);
        return t === null ? [] : [t];
      });
      const which =
        hit === undefined
          ? []
          : stratifiedSample(
              site.map((p) => ({ id: p.id, stratum: p.position })),
              hit.measured,
              1,
            )
              .map((c) => c.id)
              .sort();
      const mean = tonnes.length === 0 ? null : tonnes.reduce((a, b) => a + b, 0) / tonnes.length;
      return {
        site: s.site,
        plots: s.plots,
        coverageNow: s.coverage,
        withheldNow: s.medianHaircut,
        measure: hit?.measured ?? null,
        coverageAfter: hit?.coverage ?? null,
        withheldAfter: hit?.haircut ?? null,
        which,
        opens: hit === undefined ? 0 : tonnes.length,
        creditPerHectare: hit === undefined || mean === null ? null : mean * (1 - hit.haircut),
      };
    })
    .sort((a, b) => (a.measure ?? Infinity) - (b.measure ?? Infinity));
}
