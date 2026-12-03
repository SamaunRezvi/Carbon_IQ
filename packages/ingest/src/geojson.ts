import type { Subplot } from "./mangrove.js";

export interface PlotFeature {
  readonly type: "Feature";
  readonly geometry: { readonly type: "Point"; readonly coordinates: readonly [number, number] };
  readonly properties: {
    readonly id: string;
    readonly stand: Subplot["stand"];
    readonly site: string;
    readonly region: string;
    readonly position: string | null;
    readonly ageYears: number | null;
    readonly surveyedAt: string | null;
    readonly trees: number;
    readonly structureIndex: number;
  };
}

export interface DatasetSource {
  readonly title: string;
  readonly attribution: string;
  readonly licence: string;
  readonly url: string;
  readonly version: string;
  readonly retrievedAt: string;
  /** Subplots left out because their recorded position is inconsistent. */
  readonly excluded: number;
}

export interface PlotCollection {
  readonly type: "FeatureCollection";
  readonly source: DatasetSource;
  readonly features: PlotFeature[];
}

const round = (value: number, digits: number): number => {
  const k = 10 ** digits;
  return Math.round(value * k) / k;
};

/** Subplots as GeoJSON points, ordered by site then identifier so the file diffs cleanly. */
export function toGeoJson(subplots: readonly Subplot[], source: DatasetSource): PlotCollection {
  const sorted = [...subplots].sort(
    (a, b) => a.site.localeCompare(b.site) || a.externalId.localeCompare(b.externalId),
  );
  return {
    type: "FeatureCollection",
    source,
    features: sorted.map((p) => ({
      type: "Feature",
      geometry: { type: "Point", coordinates: [round(p.lon, 6), round(p.lat, 6)] },
      properties: {
        id: p.externalId,
        stand: p.stand,
        site: p.site,
        region: p.region,
        position: p.position,
        ageYears: p.age,
        surveyedAt: p.measuredAt,
        trees: p.treeCount,
        structureIndex: round(p.structureIndex, 1),
      },
    })),
  };
}
