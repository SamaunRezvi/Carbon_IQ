import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import { seedSurvey, type SeedInput } from "./platform/seed.js";
import { seedSoil, type SoilSeedInput } from "./platform/soil.js";
import { memoryDb } from "./testing.js";

// Invented plots and samples used only to test the seed. They are not survey data.
const SURVEY: SeedInput = {
  source: {
    title: "Test fixture survey",
    attribution: "Test fixture",
    licence: "Test fixture",
    url: "fixture://soil",
    version: "1",
    retrievedAt: "2026-01-01",
  },
  plots: ["S1", "S2"].map((id, i) => ({
    id,
    site: "Fixture soil site",
    region: "Fixture",
    stand: "plantation",
    position: null,
    ageYears: null,
    surveyedAt: null,
    structureIndex: 100,
    lon: 90 + i * 0.001,
    lat: 22,
    trees: [],
  })),
  estimates: { level: 0.9, model: "Fixture.", target: "Fixture.", sites: [], plots: [] },
};

const SOIL: SoilSeedInput = {
  source: { url: "fixture://soil", version: "1" },
  layers: [
    { layer: 1, top: 0, bottom: 10, coredTop: 0, coredBottom: 10 },
    { layer: 2, top: 10, bottom: 30, coredTop: 15, coredBottom: 25 },
  ],
  plots: {
    S1: [
      [1, "2020-01-30", 1.1, 5, 4.5, 16],
      [2, "2020-01-30", 1.2, 5, 4.8, 4],
    ],
    S2: [[1, null, 0.9, 5, 4.6, 8]],
    GONE: [[1, null, 1, 5, 4.9, 2]],
  },
};

describe("seedSoil", () => {
  let db: Db;

  beforeAll(async () => {
    db = await memoryDb();
    await seedSurvey(db, SURVEY);
  }, 60_000);

  afterAll(async () => {
    await db.close();
  });

  it("refuses to run before the survey is loaded", async () => {
    await expect(
      seedSoil(db, { ...SOIL, source: { url: "fixture://missing", version: "1" } }),
    ).rejects.toThrow("Load the survey");
  });

  it("puts each sample on its plot and works out loss on ignition from the weights", async () => {
    expect(await seedSoil(db, SOIL)).toEqual({ skipped: false, samples: 3, unmatched: 1 });
    const { rows } = await db.query<{
      code: string;
      cored_top_cm: number;
      sampled_at: string | null;
      loi_published: number;
      loi_from_weights: number;
      plot: string;
    }>(
      `SELECT s.code, s.cored_top_cm, s.sampled_at::text AS sampled_at, s.loi_published,
              s.loi_from_weights, p.code AS plot
         FROM soil_sample s JOIN plot p ON p.id = s.plot_id ORDER BY s.code`,
    );
    expect(rows.map((r) => [r.code, r.plot])).toEqual([
      ["S1D1", "S1"],
      ["S1D2", "S1"],
      ["S2D1", "S2"],
    ]);
    expect(rows[1]?.cored_top_cm).toBe(15);
    expect(rows[0]?.sampled_at).toBe("2020-01-30");
    expect(rows[2]?.sampled_at).toBeNull();
    // The published figure is kept even where it disagrees with the weights.
    expect(rows[0]?.loi_published).toBe(16);
    expect(rows[0]?.loi_from_weights).toBeCloseTo(10, 10);
  });

  it("changes nothing on a second run", async () => {
    expect((await seedSoil(db, SOIL)).skipped).toBe(true);
    const { rows } = await db.query<{ n: number }>("SELECT count(*)::int AS n FROM soil_sample");
    expect(rows[0]?.n).toBe(3);
  });

  it("rejects a core that lies outside its layer", async () => {
    const plot = await db.query<{ id: string }>("SELECT id::text AS id FROM plot LIMIT 1");
    await expect(
      db.query(
        `INSERT INTO soil_sample (plot_id, origin, dataset_id, code, layer, top_cm, bottom_cm,
           cored_top_cm, cored_bottom_cm, bulk_density, dry_mass_g, ash_mass_g, loi_published)
         SELECT $1::bigint, 'published_dataset', dataset_id, 'X', 9, 0, 10, 5, 20, 1, 5, 4, 1
           FROM plot WHERE id = $1::bigint`,
        [plot.rows[0]?.id],
      ),
    ).rejects.toThrow();
  });
});
