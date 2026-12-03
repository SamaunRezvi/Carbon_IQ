import data from "../data/estimates.json";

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
