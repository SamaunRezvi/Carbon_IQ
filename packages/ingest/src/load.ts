import type { Pool, PoolClient } from "pg";
import type { Subplot } from "./mangrove.js";
import { MANGROVE_SOURCE, STRUCTURE_INDEX } from "./sources.js";

export interface LoadResult {
  readonly datasetId: number;
  readonly plots: number;
  /** True when the dataset was already loaded and nothing was written. */
  readonly skipped: boolean;
}

async function firstId(client: PoolClient, sql: string, params: unknown[]): Promise<number | null> {
  const { rows } = await client.query<{ id: string }>(sql, params);
  const id = rows[0]?.id;
  return id === undefined ? null : Number(id);
}

/** Write the source, dataset, sites, plots and measurements in one transaction. Safe to run twice. */
export async function loadMangrove(
  pool: Pool,
  subplots: readonly Subplot[],
  retrievedAt: string,
): Promise<LoadResult> {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const s = MANGROVE_SOURCE;
    const sourceId =
      (await firstId(client, "SELECT id FROM source WHERE url = $1", [s.url])) ??
      (await firstId(
        client,
        `INSERT INTO source (title, licence, url, retrieved_at, attribution)
         VALUES ($1, $2, $3, $4, $5) RETURNING id`,
        [s.title, s.licence, s.url, retrievedAt, s.attribution],
      ));
    const datasetId =
      (await firstId(client, "SELECT id FROM dataset WHERE source_id = $1 AND version = $2", [
        sourceId,
        s.version,
      ])) ??
      (await firstId(
        client,
        "INSERT INTO dataset (source_id, version, description) VALUES ($1, $2, $3) RETURNING id",
        [sourceId, s.version, s.description],
      ));
    if (sourceId === null || datasetId === null) throw new Error("Could not record the source");

    const existing = await client.query<{ n: string }>(
      "SELECT count(*) AS n FROM plot WHERE dataset_id = $1",
      [datasetId],
    );
    if (Number(existing.rows[0]?.n) > 0) {
      await client.query("ROLLBACK");
      return { datasetId, plots: Number(existing.rows[0]?.n), skipped: true };
    }

    const siteIds = new Map<string, number>();
    for (const p of subplots) {
      if (siteIds.has(p.site)) continue;
      const id = await firstId(
        client,
        `INSERT INTO site (name, region) VALUES ($1, $2)
         ON CONFLICT (name) DO UPDATE SET name = EXCLUDED.name RETURNING id`,
        [p.site, p.region],
      );
      if (id === null) throw new Error(`Could not record site ${p.site}`);
      siteIds.set(p.site, id);
    }

    for (const p of subplots) {
      const attributes = {
        external_id: p.externalId,
        stand: p.stand,
        position: p.position,
        age_years: p.age,
        trees_measured: p.treeCount,
      };
      const plotId = await firstId(
        client,
        `INSERT INTO plot (site_id, dataset_id, origin, lon, lat, attributes)
         VALUES ($1, $2, 'published_dataset', $3, $4, $5) RETURNING id`,
        [siteIds.get(p.site), datasetId, p.lon, p.lat, attributes],
      );
      await client.query(
        `INSERT INTO measurement
           (plot_id, origin, variable, value, unit, method, measured_at, dataset_id)
         VALUES ($1, 'published_dataset', $2, $3, $4, $5, $6, $7)`,
        [
          plotId,
          STRUCTURE_INDEX.variable,
          p.structureIndex,
          STRUCTURE_INDEX.unit,
          STRUCTURE_INDEX.method,
          p.measuredAt,
          datasetId,
        ],
      );
    }
    await client.query("COMMIT");
    return { datasetId, plots: subplots.length, skipped: false };
  } catch (error) {
    await client.query("ROLLBACK").catch(() => undefined);
    throw error;
  } finally {
    client.release();
  }
}
