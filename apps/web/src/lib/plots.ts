import data from "../data/plots.json";

export type Stand = "plantation" | "reference";

export interface PlotProperties {
  readonly id: string;
  readonly stand: Stand;
  readonly site: string;
  readonly region: string;
  readonly position: string | null;
  readonly ageYears: number | null;
  readonly surveyedAt: string | null;
  readonly trees: number;
  readonly structureIndex: number;
}

export interface PlotFeature {
  readonly type: "Feature";
  readonly geometry: { readonly type: "Point"; readonly coordinates: [number, number] };
  readonly properties: PlotProperties;
}

export interface DatasetSource {
  readonly title: string;
  readonly attribution: string;
  readonly licence: string;
  readonly url: string;
  readonly version: string;
  readonly retrievedAt: string;
  readonly excluded: number;
}

export interface PlotCollection {
  readonly type: "FeatureCollection";
  readonly source: DatasetSource;
  readonly features: PlotFeature[];
}

export const plots = data as PlotCollection;

export interface SiteSummary {
  readonly site: string;
  readonly region: string;
  readonly stand: Stand;
  readonly count: number;
}

/** Subplot counts per site, largest first. */
export function summarizeSites(collection: PlotCollection): SiteSummary[] {
  const bySite = new Map<string, SiteSummary>();
  for (const { properties: p } of collection.features) {
    const current = bySite.get(p.site);
    bySite.set(p.site, {
      site: p.site,
      region: p.region,
      stand: p.stand,
      count: (current?.count ?? 0) + 1,
    });
  }
  return [...bySite.values()].sort((a, b) => b.count - a.count || a.site.localeCompare(b.site));
}

const LOCATIONS = new Map(plots.features.map((f) => [f.properties.id, f.geometry.coordinates]));

/** Surveyed position of a plot as [longitude, latitude], or null for an unknown id. */
export function locationOf(id: string): readonly [number, number] | null {
  return LOCATIONS.get(id) ?? null;
}
