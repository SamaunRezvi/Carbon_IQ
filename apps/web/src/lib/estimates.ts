import data from "../data/estimates.json";
import explained from "../data/explanations.json";

export interface SiteReliability {
  readonly site: string;
  readonly plots: number;
  /** Share of plots whose measured value was at or above the bound, with the site left out. */
  readonly coverage: number;
  readonly medianHaircut: number;
  readonly quantile: number | null;
}

export interface PlotEstimate {
  readonly id: string;
  readonly site: string;
  readonly point: number;
  readonly lower: number;
  readonly haircut: number;
}

export interface EstimateReport {
  readonly level: number;
  readonly target: string;
  readonly model: string;
  readonly overall: {
    readonly plots: number;
    readonly sites: number;
    readonly coverage: number;
    readonly medianHaircut: number;
  };
  readonly sites: SiteReliability[];
  readonly plots: PlotEstimate[];
}

export const report = data as EstimateReport;

export const percent = (share: number): string => `${(share * 100).toFixed(1)}%`;
export const whole = (value: number): string => Math.round(value).toLocaleString("en");

export function plotsOf(site: string): PlotEstimate[] {
  return report.plots.filter((p) => p.site === site);
}

/** Share by which the estimate sits above (+) or below (-) the model answer with one driver swapped out. */
export interface PlotDrivers {
  readonly age: number;
  readonly position: number;
  readonly location: number;
}

const DRIVERS = new Map<string, PlotDrivers>(
  (
    explained as {
      drivers: { id: string; age: number; position: number; location: number }[];
    }
  ).drivers.map((d) => [d.id, { age: d.age, position: d.position, location: d.location }]),
);

export function driversOf(id: string): PlotDrivers | null {
  return DRIVERS.get(id) ?? null;
}

export const signedPercent = (share: number): string =>
  `${share >= 0 ? "+" : "-"}${Math.abs(share * 100).toFixed(0)}%`;

export interface SamplingPriority {
  readonly site: string;
  readonly plots: number;
  readonly coverage: number;
  readonly shortfall: number;
  readonly medianHaircut: number;
}

/**
 * Sites ranked for the next measured plots: the further the lower bound fell short of the
 * target when the site was left out, the earlier it comes. A rule on the measured reliability,
 * not a trained model, and it has not been shown to beat choosing sites at random.
 */
export function samplingPriority(): SamplingPriority[] {
  return report.sites
    .map((s) => ({
      site: s.site,
      plots: s.plots,
      coverage: s.coverage,
      shortfall: Math.max(0, report.level - s.coverage),
      medianHaircut: s.medianHaircut,
    }))
    .sort((a, b) => b.shortfall - a.shortfall || b.medianHaircut - a.medianHaircut);
}
