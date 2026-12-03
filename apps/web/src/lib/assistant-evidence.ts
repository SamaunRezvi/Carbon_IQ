import type { Evidence } from "@carbon-iq/assistant";
import { report } from "./estimates";
import { plots } from "./plots";
import { sandbox } from "./sandbox";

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
  // The only ledger in the app today is the demonstration one, so that is what gets checked.
  ledger: () => {
    const demo = sandbox(null);
    return { entries: demo.entries.length, valid: demo.verification.valid };
  },
};
