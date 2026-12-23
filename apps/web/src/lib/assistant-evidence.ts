import type { Evidence } from "@carbon-iq/assistant";
import { report } from "./estimates";
import { forecastPlotCodes, HORIZONS, plotCredit, siteForecasts } from "./forecast";
import { AGE_RANGE, GROWTH_PAPER } from "./growth";
import { plots } from "./plots";
import { plotBiomass } from "./biomass";
import { sandbox } from "./sandbox";
import { soilCarbonByPlot } from "./soil";
import { siteStorms, STORM_YEARS } from "./storms";
import { unlockPlans } from "./unlock";
import { saplingsOf, treesOf } from "./trees";

const estimates = new Map(report.plots.map((p) => [p.id, p]));

/** What the assistant is allowed to read. Built from the same files the other pages use. */
export const evidence: Evidence = {
  plots: plots.features.map(({ properties: p }) => {
    const estimate = estimates.get(p.id);
    return {
      id: p.id,
      site: p.site,
      stand: p.stand,
      position: p.position,
      ageYears: p.ageYears,
      surveyedAt: p.surveyedAt,
      structureIndex: p.structureIndex,
      point: estimate?.point ?? null,
      lower: estimate?.lower ?? null,
      haircut: estimate?.haircut ?? null,
    };
  }),
  sites: report.sites.map((s) => ({
    site: s.site,
    plots: s.plots,
    coverage: s.coverage,
    medianHaircut: s.medianHaircut,
  })),
  overall: { ...report.overall, level: report.level },
  sources: [
    {
      title: plots.source.title,
      attribution: plots.source.attribution,
      licence: plots.source.licence,
      url: plots.source.url,
      retrievedAt: plots.source.retrievedAt,
    },
  ],
  soil: soilCarbonByPlot().map(({ id, layers, carbon }) => ({
    id,
    layers,
    estimated: carbon.estimated,
    total: carbon.total,
    kept: carbon.kept,
    keptDepth: carbon.keptDepth,
    beyondFit: carbon.beyondFit,
    floored: carbon.floored,
  })),
  biomass: plots.features.map(({ properties: { id } }) => {
    const trees = treesOf(id);
    const saplings = saplingsOf(id);
    const b = plotBiomass(trees, saplings);
    return {
      id,
      trees: trees.length,
      saplings: saplings.length,
      agb: b.trees.agb + b.saplings.agb,
      bgb: b.trees.bgb + b.saplings.bgb,
      treeCarbon: b.trees.carbon,
      saplingCarbon: b.saplings.carbon,
      carbon: b.carbon,
      spread: b.spread,
    };
  }),
  forecast: siteForecasts().map((f) => ({
    site: f.site,
    horizons: [...HORIZONS],
    tonnes: f.mean,
    credit: f.credit,
    withheld: f.withheld,
    capped: f.cappedAt,
    maxAge: AGE_RANGE[1],
    citation: GROWTH_PAPER.citation,
  })),
  plotForecast: forecastPlotCodes().flatMap((id) => {
    const c = plotCredit(id);
    return c === null
      ? []
      : [
          {
            id,
            site: c.site,
            age: c.age,
            horizons: [...HORIZONS],
            tonnes: c.tonnes,
            credit: c.credit,
            withheld: c.withheld,
            capped: c.capped,
          },
        ];
  }),
  storms: siteStorms().map((s) => ({
    site: s.site,
    first: STORM_YEARS.first,
    last: STORM_YEARS.last,
    gale: s.gale,
    hurricane: s.hurricane,
  })),
  unlock: unlockPlans().map((u) => ({
    site: u.site,
    coverageNow: u.coverageNow,
    withheldNow: u.withheldNow,
    measure: u.measure,
    coverageAfter: u.coverageAfter,
    withheldAfter: u.withheldAfter,
    opens: u.opens,
    creditPerHectare: u.creditPerHectare,
    surveyed: u.plots,
  })),
  // The only ledger in the app today is the demonstration one, so that is what gets checked.
  ledger: () => {
    const demo = sandbox(null);
    return { entries: demo.entries.length, valid: demo.verification.valid };
  },
};
