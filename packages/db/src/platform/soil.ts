import type { Db } from "../db.js";
import { audit, first } from "./context.js";

/** [layer, sampled on, bulk density g cm-3, dry mass g, ash mass g, loss on ignition %]. */
export type SoilSeedRow = readonly [number, string | null, number, number, number, number];

export interface SoilSeedInput {
  readonly source: { readonly url: string; readonly version: string };
  readonly layers: readonly {
    readonly layer: number;
    readonly top: number;
    readonly bottom: number;
    readonly coredTop: number;
    readonly coredBottom: number;
  }[];
  readonly plots: Readonly<Record<string, readonly SoilSeedRow[]>>;
}

export interface SoilSeedResult {
  readonly skipped: boolean;
  readonly samples: number;
  /** Samples whose plot code is not in the dataset. */
  readonly unmatched: number;
}

/**
 * Loads the published soil samples onto the survey's plots. Runs after the survey seed and
 * only once per dataset: a second run finds the samples and changes nothing.
 */
export async function seedSoil(db: Db, input: SoilSeedInput): Promise<SoilSeedResult> {
  return db.transaction(async (tx) => {
    const dataset = await first<{ id: string }>(
      tx,
      `SELECT d.id::text AS id FROM dataset d JOIN source s ON s.id = d.source_id
        WHERE s.url = $1 AND d.version = $2`,
      [input.source.url, input.source.version],
    );
    if (dataset === undefined) throw new Error("Load the survey before its soil samples");
    const existing = await first<{ id: string }>(
      tx,
      "SELECT id::text AS id FROM soil_sample WHERE dataset_id = $1 LIMIT 1",
      [dataset.id],
    );
    if (existing !== undefined) return { skipped: true, samples: 0, unmatched: 0 };

    const plots = new Map(
      (
        await tx.query<{ id: string; code: string }>(
          "SELECT id::text AS id, code FROM plot WHERE dataset_id = $1 AND code IS NOT NULL",
          [dataset.id],
        )
      ).rows.map((r) => [r.code, r.id]),
    );
    const layers = new Map(input.layers.map((l) => [l.layer, l]));

    const columns: unknown[][] = Array.from({ length: 12 }, () => []);
    let unmatched = 0;
    for (const [code, rows] of Object.entries(input.plots)) {
      const plotId = plots.get(code);
      if (plotId === undefined) {
        unmatched += rows.length;
        continue;
      }
      for (const [layer, sampledAt, bulkDensity, dryMass, ashMass, loi] of rows) {
        const l = layers.get(layer);
        if (l === undefined) throw new Error(`Soil layer ${String(layer)} is not defined`);
        const values = [
          plotId,
          `${code}D${String(layer)}`,
          layer,
          l.top,
          l.bottom,
          l.coredTop,
          l.coredBottom,
          sampledAt,
          bulkDensity,
          dryMass,
          ashMass,
          loi,
        ];
        values.forEach((v, i) => columns[i]?.push(v));
      }
    }

    const samples = columns[0]?.length ?? 0;
    if (samples > 0) {
      // One statement for every sample, so the seed stays quick over a remote connection.
      await tx.query(
        `INSERT INTO soil_sample
           (plot_id, origin, dataset_id, code, layer, top_cm, bottom_cm, cored_top_cm,
            cored_bottom_cm, sampled_at, bulk_density, dry_mass_g, ash_mass_g, loi_published)
         SELECT p, 'published_dataset', $13::bigint, c, l, t, b, ct, cb, d, bd, dm, am, loi
           FROM unnest($1::bigint[], $2::text[], $3::smallint[], $4::float8[], $5::float8[],
                       $6::float8[], $7::float8[], $8::date[], $9::float8[], $10::float8[],
                       $11::float8[], $12::float8[])
             AS u(p, c, l, t, b, ct, cb, d, bd, dm, am, loi)`,
        [...columns, dataset.id],
      );
    }
    await audit(
      tx,
      null,
      null,
      "data.seeded",
      { type: "dataset", id: dataset.id },
      { source: input.source.url, version: input.source.version, soilSamples: samples, unmatched },
    );
    return { skipped: false, samples, unmatched };
  });
}
