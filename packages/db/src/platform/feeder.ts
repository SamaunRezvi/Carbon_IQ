import { createPrivateKey, generateKeyPairSync, sign } from "node:crypto";
import { VARIABLES, signingText, type DeviceMessage, type ReadingValue } from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import { addCalibration, registerDevice } from "./readings.js";
import { audit, authorize, first, iso, must, type Actor } from "./context.js";

/**
 * The feeder plays the part of field stations until real ones are installed. It keeps
 * prepared messages in feed_item and sends each one, signed, through the same readings API
 * a real station uses, so the platform cannot tell the difference in handling. Everything it
 * owns is recorded with origin "simulated" and is removed by the purge command.
 */

export interface StationInput {
  readonly id: string;
  readonly siteName: string;
  readonly plotCode: string;
  readonly label: string;
  readonly variables: readonly string[];
}

export async function createStation(db: Db, actor: Actor, input: StationInput): Promise<void> {
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  await registerDevice(db, actor, {
    ...input,
    publicKey: publicKey.export({ format: "der", type: "spki" }).toString("base64"),
    origin: "simulated",
  });
  await db.query("INSERT INTO feed_key (device_id, private_key) VALUES ($1, $2)", [
    input.id,
    privateKey.export({ format: "der", type: "pkcs8" }).toString("base64"),
  ]);
  const now = new Date();
  const until = new Date(now.getTime() + 365 * 24 * 3600 * 1000);
  for (const variable of input.variables) {
    await addCalibration(db, actor, {
      deviceId: input.id,
      variable,
      offset: 0,
      scale: 1,
      reference: "Station setup",
      certificate: `SETUP-${input.id}-${variable}`,
      // Back-dated a year so a planned backlog is already covered.
      performedAt: new Date(now.getTime() - 365 * 24 * 3600 * 1000).toISOString(),
      validUntil: until.toISOString(),
    });
  }
}

/** Small seeded generator so a planned feed repeats for its seed. */
function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const HOUR = 3600 * 1000;
// Mean water level relative to plot ground, by tidal position. Seaward plots sit lower.
const BASE_LEVEL: Readonly<Record<string, number>> = {
  Seaside: 0.1,
  Middle: -0.35,
  Landward: -0.95,
};

/** Shapes for the planned feed: two tidal constituents, seasons and a day cycle, plus noise. */
export function plannedValues(
  variables: readonly string[],
  position: string | null,
  at: Date,
  noise: () => number,
): ReadingValue[] {
  const t = at.getTime() / HOUR;
  const start = Date.UTC(at.getUTCFullYear(), 0, 1);
  const day = (at.getTime() - start) / (24 * HOUR);
  const hourOfDay = ((at.getUTCHours() + 6) % 24) + at.getUTCMinutes() / 60;
  const gauss = (): number => (noise() + noise() + noise() - 1.5) * 0.8;
  const tide = 1.1 * Math.cos((2 * Math.PI * t) / 12.42) + 0.45 * Math.cos((2 * Math.PI * t) / 12);
  const value = (variable: string): number => {
    switch (variable) {
      case "water_level":
        return (BASE_LEVEL[position ?? "Middle"] ?? -0.35) + tide + 0.03 * gauss();
      case "salinity":
        return Math.max(
          0,
          17 + 9 * Math.cos((2 * Math.PI * (day - 120)) / 365) + 0.8 * tide + 0.4 * gauss(),
        );
      case "water_temperature":
        return (
          27 +
          4 * Math.cos((2 * Math.PI * (day - 150)) / 365) +
          0.8 * Math.cos((2 * Math.PI * (hourOfDay - 15)) / 24) +
          0.15 * gauss()
        );
      default:
        return (
          26 +
          5 * Math.cos((2 * Math.PI * (day - 130)) / 365) +
          4 * Math.cos((2 * Math.PI * (hourOfDay - 14)) / 24) +
          0.3 * gauss()
        );
    }
  };
  return variables.map((variable) => ({
    variable,
    value: Math.round(value(variable) * 1000) / 1000,
    unit: VARIABLES[variable]?.unit ?? "",
  }));
}

/** Prepares messages every `stepMinutes` from `from` to `to` for one station. */
export async function planFeed(
  db: Db,
  actor: Actor | null,
  input: {
    readonly deviceId: string;
    readonly from: Date;
    readonly to: Date;
    readonly stepMinutes: number;
    readonly seed: number;
  },
): Promise<number> {
  // A null actor is the scheduled job keeping stations supplied.
  const role = actor === null ? null : authorize(actor, "device.manage");
  if (!(input.stepMinutes >= 1) || !(input.to > input.from))
    throw new Error("Need a positive step and a later end.");
  return db.transaction(async (tx) => {
    const device = await must<{ variables: string[]; position: string | null }>(
      tx,
      `SELECT d.variables, p.attributes->>'position' AS position FROM device d
         JOIN feed_key k ON k.device_id = d.id LEFT JOIN plot p ON p.id = d.plot_id WHERE d.id = $1`,
      [input.deviceId],
      "The feeder holds no key for that station.",
    );
    const last = await first<{ seq: string | null; due: Date | null }>(
      tx,
      "SELECT max(seq)::text AS seq, max(due_at) AS due FROM feed_item WHERE device_id = $1",
      [input.deviceId],
    );
    let seq = last?.seq == null ? 0 : Number(last.seq) + 1;
    const after = last?.due == null ? 0 : last.due.getTime();
    const noise = rng(input.seed);
    let planned = 0;
    for (
      let t = input.from.getTime();
      t <= input.to.getTime();
      t += input.stepMinutes * 60 * 1000
    ) {
      if (t <= after) continue;
      const at = new Date(t);
      await tx.query(
        "INSERT INTO feed_item (device_id, seq, due_at, readings) VALUES ($1, $2, $3, $4)",
        [
          input.deviceId,
          seq,
          at.toISOString(),
          JSON.stringify(plannedValues(device.variables, device.position, at, noise)),
        ],
      );
      seq += 1;
      planned += 1;
    }
    await audit(
      tx,
      actor,
      role,
      "station.planned",
      { type: "device", id: input.deviceId },
      { messages: planned },
    );
    return planned;
  });
}

export type Sender = (body: unknown) => Promise<string>;

/** Posts to the readings endpoint, as a station would. */
export const httpSender =
  (endpoint: string): Sender =>
  async (body) => {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
    });
    const text = await response.text();
    let status = String(response.status);
    try {
      const parsed = JSON.parse(text) as { status?: string; reason?: string };
      status = parsed.reason ?? parsed.status ?? status;
    } catch {
      // Keep the HTTP status when the body is not JSON.
    }
    return status;
  };

/** Sends every message that has fallen due, oldest first. Returns how many were sent. */
export async function runFeeder(
  db: Queryable,
  send: Sender,
  now: Date = new Date(),
  limit = 500,
): Promise<{ sent: number; outcomes: Record<string, number> }> {
  const due = (
    await db.query<{
      id: string;
      device_id: string;
      seq: string;
      due_at: Date;
      readings: ReadingValue[];
      private_key: string;
    }>(
      `SELECT f.id::text AS id, f.device_id, f.seq::text AS seq, f.due_at, f.readings, k.private_key
         FROM feed_item f JOIN feed_key k ON k.device_id = f.device_id
        WHERE f.sent_at IS NULL AND f.due_at <= $1 ORDER BY f.due_at, f.device_id LIMIT $2`,
      [now.toISOString(), limit],
    )
  ).rows;
  const outcomes: Record<string, number> = {};
  for (const item of due) {
    const message: DeviceMessage = {
      deviceId: item.device_id,
      seq: Number(item.seq),
      observedAt: iso(item.due_at),
      readings: item.readings,
    };
    const key = createPrivateKey({
      key: Buffer.from(item.private_key, "base64"),
      format: "der",
      type: "pkcs8",
    });
    const signature = sign(null, Buffer.from(signingText(message), "utf8"), key).toString("base64");
    const outcome = await send({ message, signature });
    outcomes[outcome] = (outcomes[outcome] ?? 0) + 1;
    await db.query("UPDATE feed_item SET sent_at = now(), outcome = $2 WHERE id::text = $1", [
      item.id,
      outcome,
    ]);
  }
  return { sent: due.length, outcomes };
}

/** Keeps every feeder station planned a day ahead. Run by the scheduled job. */
export async function keepFeedsPlanned(db: Db, now: Date = new Date()): Promise<number> {
  const stations = (
    await db.query<{ device_id: string; due: Date | null }>(
      `SELECT k.device_id, (SELECT max(due_at) FROM feed_item WHERE device_id = k.device_id) AS due
         FROM feed_key k JOIN device d ON d.id = k.device_id WHERE d.retired_at IS NULL`,
    )
  ).rows;
  const horizon = new Date(now.getTime() + 24 * HOUR);
  let planned = 0;
  for (const s of stations) {
    if (s.due !== null && s.due >= horizon) continue;
    const from =
      s.due === null
        ? new Date(now.getTime() - 24 * HOUR)
        : new Date(s.due.getTime() + 15 * 60 * 1000);
    if (from >= horizon) continue;
    planned += await planFeed(db, null, {
      deviceId: s.device_id,
      from,
      to: horizon,
      stepMinutes: 15,
      seed: Math.floor(from.getTime() / 1000) % 2147483647,
    });
  }
  return planned;
}
