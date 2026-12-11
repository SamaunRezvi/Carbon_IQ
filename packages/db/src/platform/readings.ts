import { createPublicKey } from "node:crypto";
import {
  DomainError,
  ReadingRejected,
  VARIABLES,
  calibrate,
  checkIntegrity,
  detectAnomalies,
  parseSignedMessage,
  payloadHash,
  requireInRange,
  type Anomaly,
  type Calibration,
  type PastValue,
  type Rejection,
} from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import { audit, authorize, first, iso, must, type Actor } from "./context.js";

export type Origin = "device" | "simulated";

export interface DeviceInput {
  readonly id: string;
  readonly siteName: string;
  readonly plotCode: string | null;
  readonly label: string;
  /** Ed25519 public key, SPKI DER in base64. */
  readonly publicKey: string;
  readonly variables: readonly string[];
  readonly origin: Origin;
}

export async function registerDevice(db: Db, actor: Actor, input: DeviceInput): Promise<void> {
  const role = authorize(actor, "device.manage");
  if (!/^[A-Za-z0-9_-]{3,64}$/.test(input.id))
    throw new DomainError(
      "INVALID_INPUT",
      "Device id: 3 to 64 letters, digits, dash or underscore.",
    );
  if (input.label.trim() === "") throw new DomainError("INVALID_INPUT", "Give the device a label.");
  if (input.variables.length === 0 || input.variables.some((v) => VARIABLES[v] === undefined))
    throw new DomainError(
      "INVALID_INPUT",
      `Variables must be among: ${Object.keys(VARIABLES).join(", ")}.`,
    );
  try {
    const key = createPublicKey({
      key: Buffer.from(input.publicKey, "base64"),
      format: "der",
      type: "spki",
    });
    if (key.asymmetricKeyType !== "ed25519") throw new Error("not ed25519");
  } catch {
    throw new DomainError(
      "INVALID_INPUT",
      "The public key must be an Ed25519 key in SPKI DER, base64.",
    );
  }
  await db.transaction(async (tx) => {
    const site = await must<{ id: string }>(
      tx,
      "SELECT id::text AS id FROM site WHERE name = $1",
      [input.siteName],
      `No site is called ${input.siteName}.`,
    );
    let plotId: string | null = null;
    if (input.plotCode !== null && input.plotCode !== "") {
      const plot = await must<{ id: string; site_id: string }>(
        tx,
        "SELECT id::text AS id, site_id::text AS site_id FROM plot WHERE code = $1",
        [input.plotCode],
        `No plot has the code ${input.plotCode}.`,
      );
      if (plot.site_id !== site.id)
        throw new DomainError("INVALID_INPUT", "The plot is not at that site.");
      plotId = plot.id;
    }
    const taken = await first(tx, "SELECT 1 FROM device WHERE id = $1", [input.id]);
    if (taken !== undefined)
      throw new DomainError("INVALID_INPUT", "A device with that id exists.");
    await tx.query(
      `INSERT INTO device (id, origin, site_id, plot_id, label, public_key, variables, registered_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
      [
        input.id,
        input.origin,
        site.id,
        plotId,
        input.label.trim(),
        input.publicKey,
        [...new Set(input.variables)],
        actor.id,
      ],
    );
    await audit(
      tx,
      actor,
      role,
      "device.registered",
      { type: "device", id: input.id },
      {
        site: input.siteName,
        plot: input.plotCode,
        variables: [...new Set(input.variables)],
        origin: input.origin,
      },
    );
  });
}

export async function retireDevice(db: Db, actor: Actor, deviceId: string): Promise<void> {
  const role = authorize(actor, "device.manage");
  await db.transaction(async (tx) => {
    await must(
      tx,
      "SELECT 1 FROM device WHERE id = $1 AND retired_at IS NULL",
      [deviceId],
      "No active device has that id.",
    );
    await tx.query("UPDATE device SET retired_at = now() WHERE id = $1", [deviceId]);
    await audit(tx, actor, role, "device.retired", { type: "device", id: deviceId });
  });
}

export interface CalibrationInput {
  readonly deviceId: string;
  readonly variable: string;
  readonly offset: number;
  readonly scale: number;
  readonly reference: string;
  readonly certificate: string;
  readonly performedAt: string;
  readonly validUntil: string;
}

/** Records a calibration. Readings taken after it are corrected with offset and scale. */
export async function addCalibration(
  db: Db,
  actor: Actor,
  input: CalibrationInput,
): Promise<{ id: string }> {
  const role = authorize(actor, "device.manage");
  if (!Number.isFinite(input.offset) || !(input.scale > 0))
    throw new DomainError("INVALID_INPUT", "Offset must be a number and scale above zero.");
  if (input.reference.trim() === "" || input.certificate.trim() === "")
    throw new DomainError("INVALID_INPUT", "Name the reference instrument and the certificate.");
  if (!(Date.parse(input.validUntil) > Date.parse(input.performedAt)))
    throw new DomainError(
      "INVALID_INPUT",
      "The calibration must be valid until after it was done.",
    );
  return db.transaction(async (tx) => {
    const device = await must<{ variables: string[] }>(
      tx,
      "SELECT variables FROM device WHERE id = $1",
      [input.deviceId],
      "No device has that id.",
    );
    if (!device.variables.includes(input.variable))
      throw new DomainError("INVALID_INPUT", "The device does not report that variable.");
    const row = await first<{ id: string }>(
      tx,
      `INSERT INTO device_calibration (device_id, variable, offset_value, scale, reference, certificate, performed_by, performed_at, valid_until)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9) RETURNING id::text AS id`,
      [
        input.deviceId,
        input.variable,
        input.offset,
        input.scale,
        input.reference.trim(),
        input.certificate.trim(),
        actor.id,
        input.performedAt,
        input.validUntil,
      ],
    );
    const id = row?.id ?? "";
    await audit(
      tx,
      actor,
      role,
      "device.calibrated",
      { type: "device", id: input.deviceId },
      {
        variable: input.variable,
        offset: input.offset,
        scale: input.scale,
        certificate: input.certificate.trim(),
      },
    );
    return { id };
  });
}

export type IngestResult =
  | {
      readonly status: "accepted";
      readonly messageId: string;
      readonly anomalies: readonly Anomaly[];
    }
  | { readonly status: "rejected"; readonly reason: Rejection; readonly message: string };

// Rejections that point at an attack, not a fault, raise a critical alert on the device.
const CRITICAL: ReadonlySet<Rejection> = new Set([
  "bad_signature",
  "replayed_sequence",
  "duplicate",
  "backdated",
]);

async function reject(
  db: Db,
  deviceId: string | null,
  origin: Origin | null,
  error: ReadingRejected,
  hash: string | null,
): Promise<IngestResult> {
  await db.transaction(async (tx) => {
    await tx.query(
      "INSERT INTO reading_rejection (device_id, origin, reason, payload_hash, detail) VALUES ($1, $2, $3, $4, $5)",
      [deviceId, origin, error.reason, hash, JSON.stringify({ message: error.message })],
    );
    if (deviceId !== null && origin !== null && CRITICAL.has(error.reason)) {
      await tx.query(
        "INSERT INTO alert (device_id, kind, severity, detail) VALUES ($1, $2, 'critical', $3)",
        [deviceId, error.reason, JSON.stringify({ message: error.message })],
      );
    }
  });
  return { status: "rejected", reason: error.reason, message: error.message };
}

/**
 * The single way readings enter the system, whatever sends them. Checks the signature,
 * sequence and time, refuses impossible values, applies calibration, flags anomalies and
 * raises alerts. Integrity failures are logged and never stored as readings.
 */
export async function ingestReading(
  db: Db,
  body: unknown,
  now: Date = new Date(),
): Promise<IngestResult> {
  let signed;
  try {
    signed = parseSignedMessage(body);
  } catch (error) {
    if (error instanceof ReadingRejected) return reject(db, null, null, error, null);
    throw error;
  }
  const { message } = signed;
  const device = await first<{
    id: string;
    origin: Origin;
    public_key: string;
    variables: string[];
    retired_at: Date | null;
  }>(db, "SELECT id, origin, public_key, variables, retired_at FROM device WHERE id = $1", [
    message.deviceId,
  ]);
  if (device === undefined) {
    return reject(
      db,
      null,
      null,
      new ReadingRejected("unknown_device", "No registered device has this id."),
      null,
    );
  }
  const hash = payloadHash(message);
  try {
    return await db.transaction(async (tx) => {
      // One writer per device at a time, so sequence checks cannot race.
      await tx.query("SELECT pg_advisory_xact_lock(hashtext($1))", [`device:${device.id}`]);
      const dup = await first(tx, "SELECT 1 FROM reading_message WHERE payload_hash = $1", [hash]);
      if (dup !== undefined)
        throw new ReadingRejected("duplicate", "This exact message was already received.");
      const last = await first<{ seq: string; observed_at: Date }>(
        tx,
        "SELECT seq::text AS seq, observed_at FROM reading_message WHERE device_id = $1 ORDER BY reading_message.seq DESC LIMIT 1",
        [device.id],
      );
      checkIntegrity(
        signed,
        {
          id: device.id,
          publicKey: device.public_key,
          variables: device.variables,
          retired: device.retired_at !== null,
        },
        last === undefined ? null : { seq: Number(last.seq), observedAt: iso(last.observed_at) },
        now,
      );
      requireInRange(message);

      const cals = (
        await tx.query<{
          id: string;
          variable: string;
          offset_value: number;
          scale: number;
          performed_at: Date;
          valid_until: Date;
        }>(
          "SELECT id::text AS id, variable, offset_value, scale, performed_at, valid_until FROM device_calibration WHERE device_id = $1",
          [device.id],
        )
      ).rows;
      const byVariable: Record<string, Calibration[]> = {};
      for (const c of cals) {
        (byVariable[c.variable] ??= []).push({
          id: c.id,
          offset: c.offset_value,
          scale: c.scale,
          performedAt: iso(c.performed_at),
          validUntil: iso(c.valid_until),
        });
      }
      const { values, anomalies: calibrationIssues } = calibrate(message, byVariable);

      const history: Record<string, PastValue[]> = {};
      const past = (
        await tx.query<{ variable: string; value: number; observed_at: Date }>(
          `SELECT r.variable, r.value, m.observed_at FROM reading r JOIN reading_message m ON m.id = r.message_id
            WHERE m.device_id = $1 AND m.observed_at > $2::timestamptz - interval '2 days'
            ORDER BY m.observed_at DESC LIMIT 400`,
          [device.id, message.observedAt],
        )
      ).rows;
      for (const p of past)
        (history[p.variable] ??= []).push({ observedAt: iso(p.observed_at), value: p.value });
      const anomalies = [
        ...calibrationIssues,
        ...detectAnomalies(message.observedAt, values, history),
      ];

      const row = await first<{ id: string }>(
        tx,
        `INSERT INTO reading_message (device_id, origin, seq, observed_at, payload_hash, signature, anomaly)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id::text AS id`,
        [
          device.id,
          device.origin,
          message.seq,
          message.observedAt,
          hash,
          signed.signature,
          anomalies.length > 0 ? "flagged" : "none",
        ],
      );
      const messageId = row?.id ?? "";
      for (const v of values) {
        await tx.query(
          "INSERT INTO reading (message_id, variable, raw_value, value, unit, calibration_id) VALUES ($1, $2, $3, $4, $5, $6)",
          [messageId, v.variable, v.raw, v.value, v.unit, v.calibrationId],
        );
      }
      for (const a of anomalies) {
        await tx.query(
          "INSERT INTO alert (device_id, message_id, kind, severity, detail) VALUES ($1, $2, $3, 'warning', $4)",
          [
            device.id,
            messageId,
            a.kind,
            JSON.stringify({ variable: a.variable, message: a.detail }),
          ],
        );
      }
      return { status: "accepted" as const, messageId, anomalies };
    });
  } catch (error) {
    if (error instanceof ReadingRejected) return reject(db, device.id, device.origin, error, hash);
    throw error;
  }
}

export async function acknowledgeAlert(
  db: Db,
  actor: Actor,
  alertId: string,
  note: string,
): Promise<void> {
  const role = authorize(actor, "alert.acknowledge");
  if (note.trim() === "") throw new DomainError("INVALID_INPUT", "Say what was checked.");
  await db.transaction(async (tx) => {
    await must(
      tx,
      "SELECT 1 FROM alert WHERE id::text = $1 AND acknowledged_at IS NULL",
      [alertId],
      "No open alert has that id.",
    );
    await tx.query(
      "UPDATE alert SET acknowledged_by = $2, acknowledged_at = now(), note = $3 WHERE id::text = $1",
      [alertId, actor.id, note.trim()],
    );
    await audit(
      tx,
      actor,
      role,
      "alert.acknowledged",
      { type: "alert", id: alertId },
      { note: note.trim() },
    );
  });
}

/** The auditor's verdict on a message: verified against a field visit, or disputed. */
export async function judgeMessage(
  db: Db,
  actor: Actor,
  messageId: string,
  verdict: "verified" | "disputed",
): Promise<void> {
  const role = authorize(actor, "reading.verify");
  await db.transaction(async (tx) => {
    await must(
      tx,
      "SELECT 1 FROM reading_message WHERE id::text = $1",
      [messageId],
      "No message has that id.",
    );
    await tx.query(
      "UPDATE reading_message SET verification = $2, verified_by = $3, verified_at = now() WHERE id::text = $1",
      [messageId, verdict, actor.id],
    );
    await audit(tx, actor, role, `reading.${verdict}`, { type: "reading_message", id: messageId });
  });
}

// ---------- Reading back. Origin is never part of these public shapes. ----------

export interface DeviceSummary {
  readonly id: string;
  readonly label: string;
  readonly site: string;
  readonly plotCode: string | null;
  readonly variables: readonly string[];
  readonly retired: boolean;
  readonly lastSeen: string | null;
  readonly messages: number;
  readonly flagged: number;
  readonly openAlerts: number;
  readonly calibrationValidUntil: string | null;
}

export async function listDevices(q: Queryable): Promise<DeviceSummary[]> {
  const rows = (
    await q.query<{
      id: string;
      label: string;
      site: string;
      code: string | null;
      variables: string[];
      retired_at: Date | null;
      last_seen: Date | null;
      messages: number;
      flagged: number;
      open_alerts: number;
      valid_until: Date | null;
    }>(
      `SELECT d.id, d.label, s.name AS site, p.code, d.variables, d.retired_at,
              (SELECT max(observed_at) FROM reading_message WHERE device_id = d.id) AS last_seen,
              (SELECT count(*)::int FROM reading_message WHERE device_id = d.id) AS messages,
              (SELECT count(*)::int FROM reading_message WHERE device_id = d.id AND anomaly = 'flagged') AS flagged,
              (SELECT count(*)::int FROM alert WHERE device_id = d.id AND acknowledged_at IS NULL) AS open_alerts,
              (SELECT min(valid_until) FROM (SELECT DISTINCT ON (variable) valid_until FROM device_calibration
                 WHERE device_id = d.id ORDER BY variable, performed_at DESC) latest) AS valid_until
         FROM device d JOIN site s ON s.id = d.site_id LEFT JOIN plot p ON p.id = d.plot_id
        ORDER BY s.name, d.id`,
    )
  ).rows;
  return rows.map((r) => ({
    id: r.id,
    label: r.label,
    site: r.site,
    plotCode: r.code,
    variables: r.variables,
    retired: r.retired_at !== null,
    lastSeen: r.last_seen === null ? null : iso(r.last_seen),
    messages: r.messages,
    flagged: r.flagged,
    openAlerts: r.open_alerts,
    calibrationValidUntil: r.valid_until === null ? null : iso(r.valid_until),
  }));
}

export interface SeriesPoint {
  readonly at: string;
  readonly value: number;
  readonly flagged: boolean;
}

/** One variable of one device over a window, oldest first. */
export async function readingSeries(
  q: Queryable,
  deviceId: string,
  variable: string,
  hours: number,
): Promise<SeriesPoint[]> {
  const rows = (
    await q.query<{ observed_at: Date; value: number; anomaly: string }>(
      `SELECT m.observed_at, r.value, m.anomaly FROM reading r JOIN reading_message m ON m.id = r.message_id
        WHERE m.device_id = $1 AND r.variable = $2
          AND m.observed_at > (SELECT max(observed_at) FROM reading_message WHERE device_id = $1) - make_interval(hours => $3)
        ORDER BY m.observed_at`,
      [deviceId, variable, hours],
    )
  ).rows;
  return rows.map((r) => ({
    at: iso(r.observed_at),
    value: r.value,
    flagged: r.anomaly === "flagged",
  }));
}

export interface AlertRow {
  readonly id: string;
  readonly deviceId: string;
  readonly messageId: string | null;
  readonly site: string;
  readonly kind: string;
  readonly severity: string;
  readonly detail: string;
  readonly raisedAt: string;
  readonly acknowledgedAt: string | null;
  readonly note: string;
}

export async function listAlerts(q: Queryable, open: boolean, limit = 100): Promise<AlertRow[]> {
  const rows = (
    await q.query<{
      id: string;
      device_id: string;
      message_id: string | null;
      site: string;
      kind: string;
      severity: string;
      detail: { message?: string };
      raised_at: Date;
      acknowledged_at: Date | null;
      note: string;
    }>(
      `SELECT a.id::text AS id, a.device_id, a.message_id::text AS message_id, s.name AS site, a.kind, a.severity, a.detail, a.raised_at, a.acknowledged_at, a.note
         FROM alert a JOIN device d ON d.id = a.device_id JOIN site s ON s.id = d.site_id
        WHERE ($1::boolean = false OR a.acknowledged_at IS NULL)
        ORDER BY (a.severity = 'critical') DESC, a.raised_at DESC LIMIT $2`,
      [open, limit],
    )
  ).rows;
  return rows.map((r) => ({
    id: r.id,
    deviceId: r.device_id,
    messageId: r.message_id,
    site: r.site,
    kind: r.kind,
    severity: r.severity,
    detail: r.detail.message ?? "",
    raisedAt: iso(r.raised_at),
    acknowledgedAt: r.acknowledged_at === null ? null : iso(r.acknowledged_at),
    note: r.note,
  }));
}

export interface IntakeSummary {
  readonly accepted: number;
  readonly flagged: number;
  readonly verified: number;
  readonly rejected: readonly { readonly reason: string; readonly count: number }[];
}

export async function intakeSummary(q: Queryable): Promise<IntakeSummary> {
  const m = await first<{ accepted: number; flagged: number; verified: number }>(
    q,
    `SELECT count(*)::int AS accepted, count(*) FILTER (WHERE anomaly = 'flagged')::int AS flagged,
            count(*) FILTER (WHERE verification = 'verified')::int AS verified FROM reading_message`,
  );
  const rejected = (
    await q.query<{ reason: string; count: number }>(
      "SELECT reason, count(*)::int AS count FROM reading_rejection GROUP BY reason ORDER BY count DESC",
    )
  ).rows;
  return {
    accepted: m?.accepted ?? 0,
    flagged: m?.flagged ?? 0,
    verified: m?.verified ?? 0,
    rejected,
  };
}

/** Internal view for administrators and auditors only. Never sent to a public endpoint. */
export async function originCounts(
  q: Queryable,
): Promise<{ origin: Origin; devices: number; messages: number }[]> {
  return (
    await q.query<{ origin: Origin; devices: number; messages: number }>(
      `SELECT d.origin, count(DISTINCT d.id)::int AS devices, count(m.id)::int AS messages
         FROM device d LEFT JOIN reading_message m ON m.device_id = d.id GROUP BY d.origin ORDER BY d.origin`,
    )
  ).rows;
}
