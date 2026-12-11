import { fromPool, type Db } from "@carbon-iq/db";
import pg from "pg";

let cached: Db | null | undefined;

/** The shared database, or null when no DATABASE_URL is configured. */
export function database(): Db | null {
  if (cached !== undefined) return cached;
  const url = process.env.DATABASE_URL;
  cached =
    url === undefined || url === ""
      ? null
      : fromPool(new pg.Pool({ connectionString: url, max: 3, idleTimeoutMillis: 10_000 }));
  return cached;
}

export type Outcome<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly reason: "missing" | "not_migrated" | "unreachable" };

const UNDEFINED_TABLE = "42P01";

/** Runs a read against the database and turns setup problems into a state a page can show. */
export async function read<T>(fn: (db: Db) => Promise<T>): Promise<Outcome<T>> {
  const db = database();
  if (db === null) return { ok: false, reason: "missing" };
  try {
    return { ok: true, value: await fn(db) };
  } catch (error) {
    if ((error as { code?: string }).code === UNDEFINED_TABLE)
      return { ok: false, reason: "not_migrated" };
    console.error("Database read failed", error);
    return { ok: false, reason: "unreachable" };
  }
}

export const OUTCOME_TEXT: Record<"missing" | "not_migrated" | "unreachable", string> = {
  missing: "No database is connected to this deployment.",
  not_migrated:
    "The database is connected but its tables are not set up yet. They are created on the next deploy.",
  unreachable: "The database did not answer. Try again in a minute.",
};
