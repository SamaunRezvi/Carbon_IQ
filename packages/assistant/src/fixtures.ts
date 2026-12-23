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
  soil: [
    {
      id: "WT1P3SP1",
      layers: 5,
      estimated: 5,
      total: 101.25,
      kept: 101.25,
      keptDepth: 100,
      beyondFit: 1,
      floored: 0,
    },
    {
      id: "SB2P1SP1",
      layers: 3,
      estimated: 3,
      total: null,
      kept: 44.5,
      keptDepth: 50,
      beyondFit: 0,
      floored: 1,
    },
  ],
  biomass: [
    {
      id: "WT1P3SP1",
      trees: 8,
      saplings: 4,
      agb: 150.4,
      bgb: 80.2,
      treeCarbon: 95.15,
      saplingCarbon: 6.2,
      carbon: 101.35,
      spread: [90.1, 140.6],
    },
  ],
  forecast: [
    {
      site: "Hatiya",
      horizons: [0, 5, 10, 20],
      tonnes: [200, 220, 240, 280],
      credit: [110, 121, 132, 154],
      withheld: 0.45,
      capped: [false, false, false, true],
      maxAge: 42,
      citation: "Test authors (2026)",
    },
  ],
  ledger: () => ({ entries: 4, valid: true }),
};
