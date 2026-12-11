import { PGlite } from "@electric-sql/pglite";
import type { Db, Queryable } from "./db.js";
import { migrate } from "./migrate.js";

type Tx = Pick<PGlite, "query" | "exec">;

function wrap(target: Tx): Queryable {
  return {
    // The row type is the caller's statement about its own query.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
    async query<T>(sql: string, params: readonly unknown[] = []) {
      const result = await target.query<T>(sql, params as unknown[]);
      return { rows: result.rows };
    },
    async exec(sql: string) {
      await target.exec(sql);
    },
  };
}

/**
 * A throwaway in-memory PostgreSQL with every migration applied. Tests use it so they never
 * touch a real database.
 */
export async function memoryDb(): Promise<Db> {
  const pg = await PGlite.create();
  const base = wrap(pg);
  const db: Db = {
    ...base,
    session: (fn) => fn(base),
    transaction: (fn) => pg.transaction((tx) => fn(wrap(tx))),
    close: () => pg.close(),
  };
  await migrate(db);
  return db;
}
