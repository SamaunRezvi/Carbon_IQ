import type { Evidence } from "./types.js";

/** Small invented evidence for unit tests. It is not data about real plots. */
export const fixture: Evidence = {
  plots: [
    {
      id: "WT1P3SP1",
      site: "Mirsharai",
      stand: "plantation",
      position: "Landward",
      ageYears: 20,
      surveyedAt: "2020-01-10",
      structureIndex: 123456,
      point: 98765,
      lower: 50000,
      haircut: 0.4938,
    },
    {
      id: "SB2P1SP1",
      site: "Sundarbans",
      stand: "reference",
      position: null,
      ageYears: null,
      surveyedAt: null,
      structureIndex: 5000,
      point: null,
      lower: null,
      haircut: null,
    },
  ],
  sites: [
    { site: "Mirsharai", plots: 12, coverage: 0.65, medianHaircut: 0.5 },
    { site: "Hatiya", plots: 20, coverage: 0.95, medianHaircut: 0.45 },
  ],
  overall: { plots: 32, sites: 2, coverage: 0.9, medianHaircut: 0.48, level: 0.9 },
  sources: [
    {
      title: "Test dataset",
      attribution: "Test authors",
      licence: "CC BY 4.0",
      url: "https://example.org/data",
      retrievedAt: "2026-01-01",
    },
  ],
  ledger: () => ({ entries: 4, valid: true }),
};
