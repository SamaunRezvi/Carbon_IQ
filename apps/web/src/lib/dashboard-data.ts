import { report, type SiteReliability } from "./estimates";
import { plots } from "./plots";

export interface DashPlot {
  readonly id: string;
  readonly site: string;
  readonly age: number;
  readonly position: string;
  /** Survey date as YYYY-MM-DD, when the source gives one. */
  readonly surveyed: string | null;
  readonly observed: number;
  readonly point: number;
  readonly lower: number;
  readonly haircut: number;
}

/** Modelled plots with their measured value, joined by plot identifier. */
export const dashPlots: readonly DashPlot[] = (() => {
  const measured = new Map(plots.features.map((f) => [f.properties.id, f.properties]));
  return report.plots.flatMap((e) => {
    const m = measured.get(e.id);
    if (m?.ageYears == null || m.position === null) return [];
    return [
      {
        id: e.id,
        site: e.site,
        age: m.ageYears,
        position: m.position,
        surveyed: m.surveyedAt ?? null,
        observed: m.structureIndex,
        point: e.point,
        lower: e.lower,
        haircut: e.haircut,
      },
    ];
  });
})();

export const POSITIONS = ["Landward", "Middle", "Seaside"] as const;

export interface Headline {
  readonly plots: number;
  readonly sites: number;
  readonly coverage: number;
  readonly medianHaircut: number;
}

/** Figures for all sites, or for one site when a filter is set. */
export function headline(site: string | null): Headline {
  if (site === null) return report.overall;
  const row = report.sites.find((s: SiteReliability) => s.site === site);
  return {
    plots: row?.plots ?? 0,
    sites: row === undefined ? 0 : 1,
    coverage: row?.coverage ?? 0,
    medianHaircut: row?.medianHaircut ?? 0,
  };
}

export interface DataQuality {
  readonly label: string;
  readonly subplots: number;
  readonly missingAge: number;
  readonly missingPosition: number;
}

/** Counts and missing-value rates for the plot records, by stand type. */
export function dataQuality(): DataQuality[] {
  return (["plantation", "reference"] as const).map((stand) => {
    const rows = plots.features.filter((f) => f.properties.stand === stand);
    return {
      label: stand === "plantation" ? "Plantation subplots" : "Reference subplots (Sundarbans)",
      subplots: rows.length,
      missingAge: rows.filter((f) => f.properties.ageYears === null).length,
      missingPosition: rows.filter((f) => f.properties.position === null).length,
    };
  });
}
