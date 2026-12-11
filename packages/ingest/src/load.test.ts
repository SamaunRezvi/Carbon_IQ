import { randomUUID } from "node:crypto";
import { fromPool } from "@carbon-iq/db";
import { migrate } from "@carbon-iq/db/migrate";
import pg from "pg";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { loadMangrove } from "./load.js";
import type { Subplot } from "./mangrove.js";

// Needs a PostgreSQL server: set DATABASE_URL to any database on it. Skipped otherwise.
const adminUrl = process.env.DATABASE_URL;
const maybe = adminUrl === undefined || adminUrl === "" ? describe.skip : describe;

// Invented subplots used only to test the loader. They are not survey data.
const subplots: Subplot[] = [
  {
    externalId: "T1",
    stand: "plantation",
    site: "Test site A",
    region: "Test division",
    position: "Middle",
    lat: 22.5,
    lon: 90.5,
    age: 12,
    measuredAt: "2020-01-30",
    treeCount: 3,
    structureIndex: 1234.5,
  },
  {
    externalId: "T2",
    stand: "reference",
    site: "Test site B",
    region: "Test division",
    position: null,
    lat: 21.9,
    lon: 90.0,
    age: null,
    measuredAt: null,
    treeCount: 2,
    structureIndex: 99,
  },
];

maybe("loadMangrove", () => {
  const dbName = `carbon_iq_test_${randomUUID().replaceAll("-", "")}`;
  let admin: pg.Pool;
  let pool: pg.Pool;

  beforeAll(async () => {
    admin = new pg.Pool({ connectionString: adminUrl });
    await admin.query(`CREATE DATABASE ${dbName}`);
    const url = new URL(adminUrl ?? "");
    url.pathname = `/${dbName}`;
    pool = new pg.Pool({ connectionString: url.toString() });
    // The database is dropped while the pool shuts down; a late disconnect is expected.
    pool.on("error", () => undefined);
    await migrate(fromPool(pool));
  });

  afterAll(async () => {
    await pool.end();
    await admin.query(`DROP DATABASE IF EXISTS ${dbName} WITH (FORCE)`);
    await admin.end();
  });

  it("writes plots, sites, measurements and the source record", async () => {
    const result = await loadMangrove(pool, subplots, "2026-12-03");
    expect(result).toMatchObject({ plots: 2, skipped: false });

    const count = async (table: string) =>
      Number((await pool.query<{ n: string }>(`SELECT count(*) AS n FROM ${table}`)).rows[0]?.n);
    expect(await count("plot")).toBe(2);
    expect(await count("site")).toBe(2);
    expect(await count("measurement")).toBe(2);

    const source = await pool.query<{ licence: string; retrieved_at: Date }>(
      "SELECT licence, retrieved_at FROM source",
    );
    expect(source.rows).toHaveLength(1);
    expect(source.rows[0]?.licence).toBe("CC BY 4.0");

    const attributes = await pool.query<{ attributes: { age_years: number | null } }>(
      "SELECT attributes FROM plot WHERE attributes->>'external_id' = 'T2'",
    );
    expect(attributes.rows[0]?.attributes.age_years).toBeNull();
  });

  it("does nothing the second time", async () => {
    const result = await loadMangrove(pool, subplots, "2026-12-03");
    expect(result).toMatchObject({ plots: 2, skipped: true });
    const { rows } = await pool.query<{ n: string }>("SELECT count(*) AS n FROM plot");
    expect(Number(rows[0]?.n)).toBe(2);
  });
});
