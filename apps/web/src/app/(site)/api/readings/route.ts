import { ingestReading } from "@carbon-iq/db";
import type { Rejection } from "@carbon-iq/core";
import { database } from "@/lib/server/db";

// A station message is small. Anything far larger is not one.
const MAX_BYTES = 16 * 1024;

const STATUS: Record<Rejection, number> = {
  malformed: 400,
  unknown_device: 401,
  retired_device: 403,
  bad_signature: 401,
  duplicate: 409,
  replayed_sequence: 409,
  out_of_order: 409,
  future_timestamp: 422,
  backdated: 422,
  unknown_variable: 422,
  wrong_unit: 422,
  out_of_range: 422,
};

/**
 * The one door for station readings. A station signs each message with its Ed25519 key; the
 * platform checks the signature, sequence, time and range, applies calibration and flags
 * anomalies. See docs/11-readings-and-devices.md for the message format.
 */
export async function POST(request: Request): Promise<Response> {
  const db = database();
  if (db === null) return Response.json({ status: "unavailable" }, { status: 503 });
  const text = await request.text();
  if (text.length > MAX_BYTES)
    return Response.json({ status: "rejected", reason: "malformed" }, { status: 413 });
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    body = null;
  }
  const result = await ingestReading(db, body);
  if (result.status === "accepted") {
    return Response.json(
      {
        status: "accepted",
        messageId: result.messageId,
        flags: result.anomalies.map((a) => a.kind),
      },
      { status: 202 },
    );
  }
  return Response.json(
    { status: "rejected", reason: result.reason, message: result.message },
    { status: STATUS[result.reason] },
  );
}
