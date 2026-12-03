import { randomUUID } from "node:crypto";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { migrate } from "./migrate.js";

// Needs a PostgreSQL server: set DATABASE_URL to any database on it. Skipped otherwise.
const adminUrl = process.env.DATABASE_URL;
const maybe = adminUrl === undefined || adminUrl === "" ? describe.skip : describe;

maybe("schema", () => {
  const dbName = `carbon_iq_test_${randomUUID().replaceAll("-", "")}`;
  let admin: pg.Pool;
  let pool: pg.Pool;

  const one = async (sql: string, params: unknown[] = []): Promise<number> => {
    const { rows } = await pool.query<{ id: string }>(sql, params);
    return Number(rows[0]?.id);
  };

  async function realPlot(origin: "published_dataset" | "simulation"): Promise<number> {
    const site = await one("INSERT INTO site (name, region) VALUES ($1, 'test') RETURNING id", [
      randomUUID(),
    ]);
    let dataset: number | null = null;
    if (origin === "published_dataset") {
      const source = await one(
        "INSERT INTO source (title, licence, url, retrieved_at, attribution) VALUES ('t', 'l', 'u', now(), 'a') RETURNING id",
      );
      dataset = await one(
        "INSERT INTO dataset (source_id, version, description) VALUES ($1, '1', 'd') RETURNING id",
        [source],
      );
    }
    return one(
      "INSERT INTO plot (site_id, dataset_id, origin, lon, lat) VALUES ($1, $2, $3, 89.5, 22.5) RETURNING id",
      [site, dataset, origin],
    );
  }

  async function estimateFor(plot: number, origin: string): Promise<number> {
    const model = await one(
      "INSERT INTO model_version (description, trained_on) VALUES ('m', '{}') RETURNING id",
    );
    return one(
      "INSERT INTO estimate (plot_id, origin, model_version_id, point, lower, level) VALUES ($1, $2, $3, 10, 6, 0.9) RETURNING id",
      [plot, origin, model],
    );
  }

  beforeAll(async () => {
    admin = new pg.Pool({ connectionString: adminUrl });
    await admin.query(`CREATE DATABASE ${dbName}`);
    const url = new URL(adminUrl ?? "");
    url.pathname = `/${dbName}`;
    pool = new pg.Pool({ connectionString: url.toString() });
    // The database is dropped while the pool shuts down; a late disconnect is expected.
    pool.on("error", () => undefined);
    await migrate(pool);
  });

  afterAll(async () => {
    await pool.end();
    await admin.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await admin.end();
  });

  it("applies once and is a no-op the second time", async () => {
    expect(await migrate(pool)).toEqual([]);
  });

  it("rejects a credit unit built on a simulated plot", async () => {
    const plot = await realPlot("simulation");
    const estimate = await estimateFor(plot, "simulation");
    await expect(
      pool.query(
        "INSERT INTO credit_unit (plot_id, origin, estimate_id, quantity) VALUES ($1, 'simulation', $2, 1)",
        [plot, estimate],
      ),
    ).rejects.toThrow(/credit_unit/);
  });

  it("rejects a measurement whose origin differs from its plot", async () => {
    const plot = await realPlot("published_dataset");
    await expect(
      pool.query(
        "INSERT INTO measurement (plot_id, origin, variable, value, unit, method) VALUES ($1, 'simulation', 'agb', 1, 't/ha', 'm')",
        [plot],
      ),
    ).rejects.toThrow(/measurement/);
  });

  it("does not let a unit be issued without consent", async () => {
    const plot = await realPlot("published_dataset");
    const estimate = await estimateFor(plot, "published_dataset");
    await expect(
      pool.query(
        "INSERT INTO credit_unit (plot_id, origin, estimate_id, quantity, state) VALUES ($1, 'published_dataset', $2, 1, 'issued')",
        [plot, estimate],
      ),
    ).rejects.toThrow(/credit_unit/);
  });

  it("keeps ledger entries append-only", async () => {
    const plot = await realPlot("published_dataset");
    const estimate = await estimateFor(plot, "published_dataset");
    const unit = await one(
      "INSERT INTO credit_unit (plot_id, origin, estimate_id, quantity) VALUES ($1, 'published_dataset', $2, 1) RETURNING id",
      [plot, estimate],
    );
    const entry = await one(
      "INSERT INTO ledger_entry (unit_id, payload, prev_hash, hash) VALUES ($1, '{}', $2, $3) RETURNING id",
      [unit, "0".repeat(64), "a".repeat(64)],
    );
    await expect(pool.query("DELETE FROM ledger_entry WHERE id = $1", [entry])).rejects.toThrow(
      /cannot be deleted/,
    );
    await expect(
      pool.query("UPDATE ledger_entry SET payload = '{\"x\":1}' WHERE id = $1", [entry]),
    ).rejects.toThrow(/cannot be changed/);
    // A second entry cannot fork the chain from the same previous hash.
    await expect(
      pool.query(
        "INSERT INTO ledger_entry (unit_id, payload, prev_hash, hash) VALUES ($1, '{}', $2, $3)",
        [unit, "0".repeat(64), "b".repeat(64)],
      ),
    ).rejects.toThrow(/prev_hash/);
  });
});
