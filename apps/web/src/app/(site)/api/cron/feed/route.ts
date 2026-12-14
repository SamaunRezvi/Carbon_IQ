import { timingSafeEqual } from "node:crypto";
import { ingestReading, keepFeedsPlanned, runFeeder } from "@carbon-iq/db";
import { database } from "@/lib/server/db";

export const dynamic = "force-dynamic";
export const maxDuration = 300;

/**
 * Scheduled run of the station feeder. Each message goes through the same intake as a
 * station's POST to /api/readings: same checks, same storage, same alerts.
 */
export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET;
  if (secret === undefined || secret === "")
    return Response.json({ status: "not configured" }, { status: 503 });
  const sent = Buffer.from(request.headers.get("authorization") ?? "");
  const want = Buffer.from(`Bearer ${secret}`);
  if (sent.length !== want.length || !timingSafeEqual(sent, want)) {
    return Response.json({ status: "forbidden" }, { status: 401 });
  }
  const db = database();
  if (db === null) return Response.json({ status: "unavailable" }, { status: 503 });
  const now = new Date();
  const planned = await keepFeedsPlanned(db, now);
  const result = await runFeeder(
    db,
    async (body) => (await ingestReading(db, body, now)).status,
    now,
    2000,
  );
  return Response.json({ planned, ...result });
}
