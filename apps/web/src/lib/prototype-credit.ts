import { dashPlots } from "./dashboard-data";
import { plotBiomass } from "./biomass";
import { report } from "./estimates";
import { saplingsOf, treesOf } from "./trees";

/** Carbon to carbon dioxide: the mass of CO2 over the mass of C, 44 over 12. */
export const CO2_PER_C = 44 / 12;

/** The share of plots at a site for which the lower bound held, below which a site needs more checking. */
const SITE_TARGET = 0.9;

/**
 * Prototype basis of a plot: tonnes of CO2e per hectare, from the carbon of its measured trees
 * and saplings (the source paper's equations). Indicative only. Null when the plot has no stems.
 */
export function prototypeTonnes(plotCode: string): number | null {
  const carbon = plotBiomass(treesOf(plotCode), saplingsOf(plotCode)).carbon;
  const tonnes = carbon * CO2_PER_C;
  return Number.isFinite(tonnes) && tonnes > 0 ? tonnes : null;
}

export interface Offerable {
  readonly id: string;
  readonly site: string;
  readonly age: number;
  readonly tonnes: number;
}

/** Plots a landowner may submit now: the site's bound held for enough plots, and the plot has stems. */
export function offerablePlots(): Offerable[] {
  const ok = new Set(report.sites.filter((s) => s.coverage >= SITE_TARGET).map((s) => s.site));
  return dashPlots.flatMap((p) => {
    if (!ok.has(p.site)) return [];
    const tonnes = prototypeTonnes(p.id);
    return tonnes === null ? [] : [{ id: p.id, site: p.site, age: p.age, tonnes }];
  });
}
