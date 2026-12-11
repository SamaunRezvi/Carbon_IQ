import type { Db } from "../db.js";
import { audit, first } from "./context.js";

export interface SeedPlot {
  readonly id: string;
  readonly site: string;
  readonly region: string;
  readonly stand: string;
  readonly position: string | null;
  readonly ageYears: number | null;
  readonly surveyedAt: string | null;
  readonly structureIndex: number;
  readonly lon: number;
  readonly lat: number;
  /** [species, dbh cm, height m] for each measured tree. */
  readonly trees: readonly (readonly [string, number, number])[];
}

export interface SeedInput {
  readonly source: {
    readonly title: string;
    readonly attribution: string;
    readonly licence: string;
    readonly url: string;
    readonly version: string;
    readonly retrievedAt: string;
  };
  readonly plots: readonly SeedPlot[];
  readonly estimates: {
    readonly level: number;
    readonly model: string;
    readonly target: string;
    readonly sites: readonly {
      readonly site: string;
      readonly plots: number;
      readonly coverage: number;
      readonly medianHaircut: number;
      readonly quantile: number | null;
    }[];
    readonly plots: readonly {
      readonly id: string;
      readonly point: number;
      readonly lower: number;
    }[];
  };
}

export interface SeedResult {
  readonly skipped: boolean;
  readonly plots: number;
  readonly estimates: number;
}

/**
 * Loads the published survey and its estimates. Runs once per dataset version: a second run
 * finds the dataset and changes nothing.
 */
export async function seedSurvey(db: Db, input: SeedInput): Promise<SeedResult> {
  return db.transaction(async (tx) => {
    const { source } = input;
    const existing = await first<{ id: string }>(
      tx,
      `SELECT d.id::text AS id FROM dataset d JOIN source s ON s.id = d.source_id
        WHERE s.url = $1 AND d.version = $2`,
      [source.url, source.version],
    );
    if (existing !== undefined) return { skipped: true, plots: 0, estimates: 0 };

    const sourceRow = await first<{ id: string }>(
      tx,
      `INSERT INTO source (title, licence, url, retrieved_at, attribution)
       VALUES ($1, $2, $3, $4, $5) RETURNING id::text AS id`,
      [source.title, source.licence, source.url, source.retrievedAt, source.attribution],
    );
    const dataset = await first<{ id: string }>(
      tx,
      `INSERT INTO dataset (source_id, version, description) VALUES ($1, $2, $3) RETURNING id::text AS id`,
      [
        sourceRow?.id,
        source.version,
        "Tree and sapling survey of plantation and reference subplots",
      ],
    );

    const siteIds = new Map<string, string>();
    for (const p of input.plots) {
      if (siteIds.has(p.site)) continue;
      const row = await first<{ id: string }>(
        tx,
        `INSERT INTO site (name, region) VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET region = EXCLUDED.region RETURNING id::text AS id`,
        [p.site, p.region],
      );
      siteIds.set(p.site, row?.id ?? "");
    }

    const plotIds = new Map<string, string>();
    for (const p of input.plots) {
      const row = await first<{ id: string }>(
        tx,
        `INSERT INTO plot (site_id, dataset_id, origin, lon, lat, code, attributes)
         VALUES ($1, $2, 'published_dataset', $3, $4, $5, $6) RETURNING id::text AS id`,
        [
          siteIds.get(p.site),
          dataset?.id,
          p.lon,
          p.lat,
          p.id,
          JSON.stringify({
            stand: p.stand,
            position: p.position,
            ageYears: p.ageYears,
            surveyedAt: p.surveyedAt,
            trees: p.trees,
          }),
        ],
      );
      const plotId = row?.id ?? "";
      plotIds.set(p.id, plotId);
      await tx.query(
        `INSERT INTO measurement (plot_id, origin, variable, value, unit, method, measured_at, dataset_id)
         VALUES ($1, 'published_dataset', 'structure_index', $2, 'cm2 m', $3, $4, $5)`,
        [
          plotId,
          p.structureIndex,
          "Sum of diameter squared times height over measured trees",
          p.surveyedAt,
          dataset?.id,
        ],
      );
    }

    const model = await first<{ id: string }>(
      tx,
      `INSERT INTO model_version (description, trained_on) VALUES ($1, ARRAY[$2::bigint]) RETURNING id::text AS id`,
      [`${input.estimates.model} Target: ${input.estimates.target}`, dataset?.id],
    );

    let estimates = 0;
    for (const e of input.estimates.plots) {
      const plotId = plotIds.get(e.id);
      if (plotId === undefined) continue;
      await tx.query(
        `INSERT INTO estimate (plot_id, origin, model_version_id, point, lower, level)
         VALUES ($1, 'published_dataset', $2, $3, $4, $5)`,
        [plotId, model?.id, e.point, e.lower, input.estimates.level],
      );
      estimates += 1;
    }
    for (const s of input.estimates.sites) {
      const siteId = siteIds.get(s.site);
      if (siteId === undefined) continue;
      await tx.query(
        `INSERT INTO calibration (site_id, model_version_id, coverage, haircut, n_plots)
         VALUES ($1, $2, $3, $4, $5)`,
        [siteId, model?.id, s.coverage, s.medianHaircut, s.plots],
      );
    }

    await audit(
      tx,
      null,
      null,
      "data.seeded",
      { type: "dataset", id: dataset?.id ?? "" },
      {
        source: source.url,
        version: source.version,
        plots: input.plots.length,
        estimates,
      },
    );
    return { skipped: false, plots: input.plots.length, estimates };
  });
}
