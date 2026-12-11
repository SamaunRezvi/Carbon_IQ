import { database } from "@/lib/server/db";

export const dynamic = "force-dynamic";

/** Says whether the database answers and how many migrations it holds. No settings are shown. */
export async function GET(): Promise<Response> {
  const db = database();
  if (db === null) return Response.json({ database: "missing" }, { status: 503 });
  try {
    const { rows } = await db.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM schema_migration",
    );
    return Response.json({ database: "connected", migrations: rows[0]?.n ?? 0 });
  } catch (error) {
    const code = (error as { code?: string }).code;
    return Response.json(
      { database: code === "42P01" ? "not_migrated" : "unreachable" },
      { status: 503 },
    );
  }
}
