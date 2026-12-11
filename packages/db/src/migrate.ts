import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Db } from "./db.js";

export const MIGRATIONS_DIR = new URL("../migrations/", import.meta.url);

const NAME_PATTERN = /^\d{4}_[a-z0-9_]+\.sql$/;
// Arbitrary constant so two runners never apply migrations at the same time.
const LOCK_KEY = 726_001;

interface Migration {
  readonly name: string;
  readonly sql: string;
  readonly checksum: string;
}

async function loadMigrations(dir: URL): Promise<Migration[]> {
  const names = (await readdir(dir)).filter((n) => n.endsWith(".sql")).sort();
  const bad = names.find((n) => !NAME_PATTERN.test(n));
  if (bad !== undefined) throw new Error(`Migration name must look like 0001_name.sql: ${bad}`);
  return Promise.all(
    names.map(async (name) => {
      const sql = await readFile(join(fileURLToPath(dir), name), "utf8");
      return { name, sql, checksum: createHash("sha256").update(sql).digest("hex") };
    }),
  );
}

/** Apply every migration not yet recorded. Returns the names applied in this run. */
export async function migrate(db: Db, dir: URL = MIGRATIONS_DIR): Promise<string[]> {
  const migrations = await loadMigrations(dir);
  return db.session(async (s) => {
    const applied: string[] = [];
    await s.query("SELECT pg_advisory_lock($1)", [LOCK_KEY]);
    try {
      await s.exec(
        `CREATE TABLE IF NOT EXISTS schema_migration (
           name text PRIMARY KEY,
           checksum text NOT NULL,
           applied_at timestamptz NOT NULL DEFAULT now()
         )`,
      );
      const done = new Map(
        (
          await s.query<{ name: string; checksum: string }>(
            "SELECT name, checksum FROM schema_migration",
          )
        ).rows.map((r) => [r.name, r.checksum]),
      );
      for (const m of migrations) {
        const recorded = done.get(m.name);
        if (recorded !== undefined) {
          if (recorded !== m.checksum)
            throw new Error(`Migration was edited after it ran: ${m.name}`);
          continue;
        }
        await s.exec("BEGIN");
        try {
          await s.exec(m.sql);
          await s.query("INSERT INTO schema_migration (name, checksum) VALUES ($1, $2)", [
            m.name,
            m.checksum,
          ]);
          await s.exec("COMMIT");
        } catch (error) {
          await s.exec("ROLLBACK");
          throw error;
        }
        applied.push(m.name);
      }
    } finally {
      await s.query("SELECT pg_advisory_unlock($1)", [LOCK_KEY]).catch(() => undefined);
    }
    return applied;
  });
}
