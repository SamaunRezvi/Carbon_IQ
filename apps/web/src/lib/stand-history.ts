import { plotBiomass } from "./biomass";
import { logSpread, regionOf, type Region } from "./growth";
import { plots } from "./plots";
import { soilOf } from "./soil";
import { saplingsOf, treesOf } from "./trees";

/** One surveyed plot of a region: the mean of its subplots, as the paper fitted its curves. */
export interface RegionPoint {
  readonly plot: string;
  readonly age: number;
  /** Mg C ha-1, trees and saplings. */
  readonly biomass: number;
  /** Mg C ha-1 to 1 m, mean of the subplots with a full core; null when none has one. */
  readonly soil: number | null;
}

export interface StandHistory {
  readonly region: Region;
  readonly age: number;
  readonly surveyedAt: string | null;
  /** This subplot at its survey. */
  readonly biomass: number;
  readonly soil: number | null;
  /** Every surveyed plantation plot of the region. */
  readonly points: readonly RegionPoint[];
  /** Standard deviation of log(observed / curve) over those plots. */
  readonly spread: number;
}

const plotOf = (subplot: string): string => subplot.replace(/SP\d+$/, "");
const mean = (values: readonly number[]): number =>
  values.reduce((s, v) => s + v, 0) / values.length;

function regionPoints(region: Region): RegionPoint[] {
  const groups = new Map<string, { age: number; biomass: number[]; soil: number[] }>();
  for (const { properties: p } of plots.features) {
    if (p.ageYears === null || regionOf(p.id) !== region) continue;
    const key = plotOf(p.id);
    const g = groups.get(key) ?? { age: p.ageYears, biomass: [], soil: [] };
    g.biomass.push(plotBiomass(treesOf(p.id), saplingsOf(p.id)).carbon);
    const total = soilOf(p.id)?.carbon.total ?? null;
    if (total !== null) g.soil.push(total);
    groups.set(key, g);
  }
  return [...groups].map(([plot, g]) => ({
    plot,
    age: g.age,
    biomass: mean(g.biomass),
    soil: g.soil.length > 0 ? mean(g.soil) : null,
  }));
}

/** What the timeline needs for one subplot; null for the reference plots, which have no age. */
export function standHistoryOf(plotId: string): StandHistory | null {
  const plot = plots.features.find((f) => f.properties.id === plotId)?.properties;
  const region = regionOf(plotId);
  if (plot === undefined || plot.ageYears === null || region === null) return null;
  const points = regionPoints(region);
  return {
    region,
    age: plot.ageYears,
    surveyedAt: plot.surveyedAt,
    biomass: plotBiomass(treesOf(plotId), saplingsOf(plotId)).carbon,
    soil: soilOf(plotId)?.carbon.total ?? null,
    points,
    spread: logSpread(
      region,
      points.map((p) => ({ age: p.age, value: p.biomass })),
    ),
  };
}
