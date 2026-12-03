import type { PlotRecord } from "@carbon-iq/simulator";
import { report } from "./estimates";
import { plots } from "./plots";

/** The modelled plots as the simulator's registered records. */
export const simRecords: readonly PlotRecord[] = (() => {
  const estimates = new Map(report.plots.map((p) => [p.id, p]));
  return plots.features.flatMap((f) => {
    const p = f.properties;
    const estimate = estimates.get(p.id);
    if (estimate === undefined || p.ageYears === null || p.position === null) return [];
    if (p.surveyedAt === null) return [];
    return [
      {
        id: p.id,
        site: p.site,
        lat: f.geometry.coordinates[1],
        lon: f.geometry.coordinates[0],
        age: p.ageYears,
        position: p.position,
        observed: p.structureIndex,
        point: estimate.point,
        surveyedAt: p.surveyedAt,
      },
    ];
  });
})();
