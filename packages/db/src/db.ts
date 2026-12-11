import type pg from "pg";

export interface Rows<T> {
  readonly rows: T[];
}

/** One connection's view: run a single statement with parameters, or a script without. */
export interface Queryable {
  query<T = Record<string, unknown>>(sql: string, params?: readonly unknown[]): Promise<Rows<T>>;
  /** Runs a script that may hold several statements. Takes no parameters. */
  exec(sql: string): Promise<void>;
}

export interface Db extends Queryable {
  /** Runs `fn` on one connection inside a transaction. Any throw rolls it back. */
  transaction<T>(fn: (tx: Queryable) => Promise<T>): Promise<T>;
  /** Runs `fn` on one connection outside a transaction, for session-level locks. */
  session<T>(fn: (s: Queryable) => Promise<T>): Promise<T>;
  close(): Promise<void>;
}

function wrapClient(client: pg.PoolClient): Queryable {
  return {
    // The row type is the caller's statement about its own query.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
    async query<T>(sql: string, params: readonly unknown[] = []) {
      const result = await client.query(sql, params as unknown[]);
      return { rows: result.rows as T[] };
    },
    async exec(sql: string) {
      await client.query(sql);
    },
  };
}

/** A database backed by a node-postgres pool. */
export function fromPool(pool: pg.Pool): Db {
  const session = async <T>(fn: (s: Queryable) => Promise<T>): Promise<T> => {
    const client = await pool.connect();
    try {
      return await fn(wrapClient(client));
    } finally {
      client.release();
    }
  };
  return {
    // The row type is the caller's statement about its own query.
    // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
    async query<T>(sql: string, params: readonly unknown[] = []) {
      const result = await pool.query(sql, params as unknown[]);
      return { rows: result.rows as T[] };
    },
    async exec(sql: string) {
      await pool.query(sql);
    },
    session,
    transaction: (fn) =>
      session(async (s) => {
        await s.exec("BEGIN");
        try {
          const value = await fn(s);
          await s.exec("COMMIT");
          return value;
        } catch (error) {
          await s.exec("ROLLBACK");
          throw error;
        }
      }),
    close: () => pool.end(),
  };
}
