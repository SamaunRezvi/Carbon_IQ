import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import { migrate } from "./migrate.js";
import { memoryDb } from "./testing.js";

describe("schema", () => {
  let db: Db;

  const one = async (sql: string, params: unknown[] = []): Promise<number> => {
    const { rows } = await db.query<{ id: string }>(sql, params);
    return Number(rows[0]?.id);
  };

  async function realPlot(origin: "published_dataset" | "simulation"): Promise<number> {
    const site = await one("INSERT INTO site (name, region) VALUES ($1, 'test') RETURNING id", [
      crypto.randomUUID(),
    ]);
    let dataset: number | null = null;
    if (origin === "published_dataset") {
      const source = await one(
        "INSERT INTO source (title, licence, url, retrieved_at, attribution) VALUES ('t', 'l', 'u', now(), 'a') RETURNING id",
      );
      dataset = await one(
        "INSERT INTO dataset (source_id, version, description) VALUES ($1, $2, 'd') RETURNING id",
        [source, crypto.randomUUID()],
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

  async function unitFor(ledger: "main" | "sandbox"): Promise<number> {
    const plot = await realPlot("published_dataset");
    const estimate = await estimateFor(plot, "published_dataset");
    return one(
      "INSERT INTO credit_unit (plot_id, origin, estimate_id, quantity, ledger) VALUES ($1, 'published_dataset', $2, 1, $3) RETURNING id",
      [plot, estimate, ledger],
    );
  }

  beforeAll(async () => {
    db = await memoryDb();
  }, 60_000);

  afterAll(async () => {
    await db.close();
  });

  it("applies once and is a no-op the second time", async () => {
    expect(await migrate(db)).toEqual([]);
  });

  it("rejects a credit unit built on a simulated plot", async () => {
    const plot = await realPlot("simulation");
    const estimate = await estimateFor(plot, "simulation");
    await expect(
      db.query(
        "INSERT INTO credit_unit (plot_id, origin, estimate_id, quantity) VALUES ($1, 'simulation', $2, 1)",
        [plot, estimate],
      ),
    ).rejects.toThrow(/credit_unit/);
  });

  it("rejects a measurement whose origin differs from its plot", async () => {
    const plot = await realPlot("published_dataset");
    await expect(
      db.query(
        "INSERT INTO measurement (plot_id, origin, variable, value, unit, method) VALUES ($1, 'simulation', 'agb', 1, 't/ha', 'm')",
        [plot],
      ),
    ).rejects.toThrow(/measurement/);
  });

  it("does not let a unit be issued without consent, or while it is an index", async () => {
    const plot = await realPlot("published_dataset");
    const estimate = await estimateFor(plot, "published_dataset");
    await expect(
      db.query(
        "INSERT INTO credit_unit (plot_id, origin, estimate_id, quantity, state) VALUES ($1, 'published_dataset', $2, 1, 'issued')",
        [plot, estimate],
      ),
    ).rejects.toThrow(/credit_unit/);
    await expect(
      db.query(
        "INSERT INTO credit_unit (plot_id, origin, estimate_id, quantity, unit) VALUES ($1, 'published_dataset', $2, 1, 'index')",
        [plot, estimate],
      ),
    ).resolves.toBeDefined();
  });

  it("keeps main ledger entries append-only", async () => {
    const unit = await unitFor("main");
    const entry = await one(
      "INSERT INTO ledger_entry (unit_id, payload, prev_hash, hash, seq) VALUES ($1, '{}', $2, $3, 0) RETURNING id",
      [unit, "0".repeat(64), "a".repeat(64)],
    );
    await expect(db.query("DELETE FROM ledger_entry WHERE id = $1", [entry])).rejects.toThrow(
      /cannot be deleted/,
    );
    await expect(
      db.query("UPDATE ledger_entry SET payload = '{\"x\":1}' WHERE id = $1", [entry]),
    ).rejects.toThrow(/cannot be changed/);
    // A second entry cannot fork the chain from the same previous hash.
    await expect(
      db.query(
        "INSERT INTO ledger_entry (unit_id, payload, prev_hash, hash, seq) VALUES ($1, '{}', $2, $3, 1)",
        [unit, "0".repeat(64), "b".repeat(64)],
      ),
    ).rejects.toThrow(/prev_hash/);
  });

  it("runs a separate sandbox chain that only the purge setting can clear", async () => {
    const unit = await unitFor("sandbox");
    const entry = await one(
      "INSERT INTO ledger_entry (unit_id, payload, prev_hash, hash, seq, ledger) VALUES ($1, '{}', $2, $3, 0, 'sandbox') RETURNING id",
      [unit, "0".repeat(64), "c".repeat(64)],
    );
    await expect(db.query("DELETE FROM ledger_entry WHERE id = $1", [entry])).rejects.toThrow(
      /cannot be deleted/,
    );
    await db.transaction(async (tx) => {
      await tx.query("SELECT set_config('carbon_iq.purge', 'on', true)");
      await tx.query("DELETE FROM ledger_entry WHERE id = $1", [entry]);
    });
    const left = await db.query("SELECT 1 FROM ledger_entry WHERE id = $1", [entry]);
    expect(left.rows).toHaveLength(0);
  });

  it("never lets the audit log change", async () => {
    await db.query(
      "INSERT INTO audit_log (seq, at, action, target_type, target_id, prev_hash, hash) VALUES (0, now(), 'a', 't', '1', $1, $2)",
      ["0".repeat(64), "d".repeat(64)],
    );
    await expect(db.query("DELETE FROM audit_log WHERE seq = 0")).rejects.toThrow(/audit log/);
    await expect(db.query("UPDATE audit_log SET action = 'b' WHERE seq = 0")).rejects.toThrow(
      /audit log/,
    );
  });
});
