import { createPublicKey, verify } from "node:crypto";
import { canonicalize, type Json } from "./canonical.js";
import { DomainError } from "./errors.js";
import { sha256Hex } from "./hash.js";

export interface VariableSpec {
  readonly unit: string;
  readonly label: string;
  /** Values outside this range cannot be physical for a mangrove plot sensor. */
  readonly min: number;
  readonly max: number;
  /** Largest believable change between two messages up to an hour apart. */
  readonly maxStep: number;
}

/**
 * Sensors a plot station can carry. The ranges are plausibility limits for a coastal site in
 * Bangladesh, used to refuse impossible values and to flag sudden jumps. They are operating
 * settings, not scientific factors, and are listed in docs/11-readings-and-devices.md.
 */
export const VARIABLES: Readonly<Record<string, VariableSpec>> = {
  water_level: { unit: "m", label: "Water level over plot ground", min: -3, max: 8, maxStep: 1.5 },
  salinity: { unit: "PSU", label: "Porewater salinity", min: 0, max: 45, maxStep: 6 },
  water_temperature: { unit: "degC", label: "Water temperature", min: 5, max: 42, maxStep: 4 },
  air_temperature: { unit: "degC", label: "Air temperature", min: 0, max: 48, maxStep: 8 },
};

/** Identical values this many messages in a row mean a stuck sensor. */
export const FLATLINE_RUN = 24;
/** A device clock this far ahead of the server is wrong. */
export const MAX_CLOCK_AHEAD_MS = 5 * 60 * 1000;
/** Stations buffer while offline. Anything older than this is refused as backdated. */
export const MAX_BACKLOG_MS = 7 * 24 * 60 * 60 * 1000;

export interface ReadingValue {
  readonly variable: string;
  readonly value: number;
  readonly unit: string;
}

export interface DeviceMessage {
  readonly deviceId: string;
  readonly seq: number;
  readonly observedAt: string;
  readonly readings: readonly ReadingValue[];
}

export interface SignedMessage {
  readonly message: DeviceMessage;
  /** Ed25519 signature of the canonical message, base64. */
  readonly signature: string;
}

export type Rejection =
  | "malformed"
  | "unknown_device"
  | "retired_device"
  | "bad_signature"
  | "duplicate"
  | "replayed_sequence"
  | "out_of_order"
  | "future_timestamp"
  | "backdated"
  | "unknown_variable"
  | "wrong_unit"
  | "out_of_range";

export class ReadingRejected extends Error {
  readonly reason: Rejection;

  constructor(reason: Rejection, message: string) {
    super(message);
    this.name = "ReadingRejected";
    this.reason = reason;
  }
}

const isObject = (v: unknown): v is Record<string, unknown> =>
  typeof v === "object" && v !== null && !Array.isArray(v);

/** Reads an untrusted request body into a signed message, or refuses it as malformed. */
export function parseSignedMessage(body: unknown): SignedMessage {
  const bad = (why: string): never => {
    throw new ReadingRejected("malformed", why);
  };
  if (!isObject(body) || !isObject(body.message)) return bad("Body must hold a message object.");
  const { message, signature } = body;
  if (typeof signature !== "string" || signature === "") return bad("Signature is missing.");
  const { deviceId, seq, observedAt, readings } = message;
  if (typeof deviceId !== "string" || !/^[A-Za-z0-9_-]{3,64}$/.test(deviceId))
    return bad("Device id is missing or malformed.");
  if (typeof seq !== "number" || !Number.isSafeInteger(seq) || seq < 0)
    return bad("Sequence must be a whole number from 0.");
  if (typeof observedAt !== "string" || Number.isNaN(Date.parse(observedAt)))
    return bad("observedAt must be an ISO time.");
  if (!Array.isArray(readings) || readings.length === 0 || readings.length > 16)
    return bad("A message carries 1 to 16 readings.");
  const values = readings.map((r: unknown): ReadingValue => {
    if (!isObject(r)) return bad("Each reading must be an object.");
    const { variable, value, unit } = r;
    if (typeof variable !== "string" || typeof unit !== "string")
      return bad("Each reading needs a variable and a unit.");
    if (typeof value !== "number" || !Number.isFinite(value))
      return bad("Each reading needs a finite value.");
    return { variable, value, unit };
  });
  if (new Set(values.map((v) => v.variable)).size !== values.length)
    return bad("A variable appears twice in one message.");
  return { message: { deviceId, seq, observedAt, readings: values }, signature };
}

const asJson = (message: DeviceMessage): Json => ({
  deviceId: message.deviceId,
  seq: message.seq,
  observedAt: message.observedAt,
  readings: message.readings.map((r) => ({ variable: r.variable, value: r.value, unit: r.unit })),
});

/** The exact bytes a device signs. Key order and spacing are fixed by canonical JSON. */
export const signingText = (message: DeviceMessage): string => canonicalize(asJson(message));

export const payloadHash = (message: DeviceMessage): string => sha256Hex(signingText(message));

/** Checks an Ed25519 signature against a device's public key (SPKI DER, base64). */
export function signatureHolds(signed: SignedMessage, publicKey: string): boolean {
  try {
    const key = createPublicKey({
      key: Buffer.from(publicKey, "base64"),
      format: "der",
      type: "spki",
    });
    return verify(
      null,
      Buffer.from(signingText(signed.message), "utf8"),
      key,
      Buffer.from(signed.signature, "base64"),
    );
  } catch {
    return false;
  }
}

export interface DeviceView {
  readonly id: string;
  readonly publicKey: string;
  readonly variables: readonly string[];
  readonly retired: boolean;
}

export interface LastSeen {
  readonly seq: number;
  readonly observedAt: string;
}

/**
 * Integrity checks, in the order a forged or replayed message is most cheaply caught.
 * Throws ReadingRejected; returns the payload hash when the message may be stored.
 */
export function checkIntegrity(
  signed: SignedMessage,
  device: DeviceView,
  last: LastSeen | null,
  now: Date,
): string {
  const { message } = signed;
  if (device.retired) throw new ReadingRejected("retired_device", "The device is retired.");
  if (!signatureHolds(signed, device.publicKey))
    throw new ReadingRejected("bad_signature", "The signature does not match the device key.");
  const observed = Date.parse(message.observedAt);
  if (observed - now.getTime() > MAX_CLOCK_AHEAD_MS)
    throw new ReadingRejected("future_timestamp", "The reading is timed in the future.");
  if (now.getTime() - observed > MAX_BACKLOG_MS)
    throw new ReadingRejected("backdated", "The reading is older than the backlog window.");
  if (last !== null) {
    if (message.seq <= last.seq)
      throw new ReadingRejected("replayed_sequence", "The sequence number was already used.");
    if (observed <= Date.parse(last.observedAt))
      throw new ReadingRejected("out_of_order", "The reading is not later than the last one.");
  }
  for (const r of message.readings) {
    const spec = VARIABLES[r.variable];
    if (spec === undefined || !device.variables.includes(r.variable))
      throw new ReadingRejected("unknown_variable", `The device does not report ${r.variable}.`);
    if (r.unit !== spec.unit)
      throw new ReadingRejected("wrong_unit", `${r.variable} must be sent in ${spec.unit}.`);
  }
  return payloadHash(message);
}

export interface Calibration {
  readonly id: string;
  readonly offset: number;
  readonly scale: number;
  readonly performedAt: string;
  readonly validUntil: string;
}

export type AnomalyKind = "spike" | "flatline" | "calibration_missing" | "calibration_expired";

export interface Anomaly {
  readonly variable: string;
  readonly kind: AnomalyKind;
  readonly detail: string;
}

export interface CalibratedValue {
  readonly variable: string;
  readonly raw: number;
  readonly value: number;
  readonly unit: string;
  readonly calibrationId: string | null;
}

/** Latest calibration done before the reading, if any. */
function calibrationAt(list: readonly Calibration[], at: number): Calibration | null {
  let best: Calibration | null = null;
  for (const c of list) {
    if (Date.parse(c.performedAt) > at) continue;
    if (best === null || Date.parse(c.performedAt) > Date.parse(best.performedAt)) best = c;
  }
  return best;
}

/**
 * Applies the calibration in force at the time of the reading. A value with no valid
 * calibration is kept raw and flagged, never dropped, so the auditor sees it.
 */
export function calibrate(
  message: DeviceMessage,
  calibrations: Readonly<Record<string, readonly Calibration[]>>,
): { values: CalibratedValue[]; anomalies: Anomaly[] } {
  const at = Date.parse(message.observedAt);
  const anomalies: Anomaly[] = [];
  const values = message.readings.map((r): CalibratedValue => {
    const c = calibrationAt(calibrations[r.variable] ?? [], at);
    if (c === null) {
      anomalies.push({
        variable: r.variable,
        kind: "calibration_missing",
        detail: "No calibration on record before this reading.",
      });
      return { ...r, raw: r.value, calibrationId: null };
    }
    if (Date.parse(c.validUntil) < at) {
      anomalies.push({
        variable: r.variable,
        kind: "calibration_expired",
        detail: `Calibration ${c.id} expired on ${c.validUntil.slice(0, 10)}.`,
      });
    }
    return { ...r, raw: r.value, value: r.value * c.scale + c.offset, calibrationId: c.id };
  });
  return { values, anomalies };
}

export interface PastValue {
  readonly observedAt: string;
  readonly value: number;
}

/**
 * Flags readings that are physically possible but suspicious: a jump too large for the time
 * since the last value, or a sensor stuck on one value. `history` is newest first.
 */
export function detectAnomalies(
  observedAt: string,
  values: readonly CalibratedValue[],
  history: Readonly<Record<string, readonly PastValue[]>>,
): Anomaly[] {
  const found: Anomaly[] = [];
  const at = Date.parse(observedAt);
  for (const v of values) {
    const spec = VARIABLES[v.variable];
    if (spec === undefined) continue;
    if (v.value < spec.min || v.value > spec.max) {
      found.push({
        variable: v.variable,
        kind: "spike",
        detail: `${v.value.toFixed(2)} ${spec.unit} is outside ${String(spec.min)} to ${String(spec.max)}.`,
      });
      continue;
    }
    const past = history[v.variable] ?? [];
    const previous = past[0];
    if (previous !== undefined && at - Date.parse(previous.observedAt) <= 60 * 60 * 1000) {
      const step = Math.abs(v.value - previous.value);
      if (step > spec.maxStep) {
        found.push({
          variable: v.variable,
          kind: "spike",
          detail: `Changed by ${step.toFixed(2)} ${spec.unit} since the last reading.`,
        });
      }
    }
    if (
      past.length >= FLATLINE_RUN - 1 &&
      past.slice(0, FLATLINE_RUN - 1).every((p) => p.value === v.value)
    ) {
      found.push({
        variable: v.variable,
        kind: "flatline",
        detail: `Same value for ${String(FLATLINE_RUN)} readings in a row.`,
      });
    }
  }
  return found;
}

/** Physical range check used before storing. Impossible values are refused outright. */
export function requireInRange(message: DeviceMessage): void {
  for (const r of message.readings) {
    const spec = VARIABLES[r.variable];
    if (spec === undefined) continue;
    // Raw values get a margin so an offset sensor is flagged by calibration, not refused.
    const margin = (spec.max - spec.min) * 0.5;
    if (r.value < spec.min - margin || r.value > spec.max + margin) {
      throw new ReadingRejected(
        "out_of_range",
        `${r.variable} ${String(r.value)} ${spec.unit} cannot be physical.`,
      );
    }
  }
}

export function assertKnownVariable(variable: string): VariableSpec {
  const spec = VARIABLES[variable];
  if (spec === undefined) throw new DomainError("INVALID_INPUT", `Unknown variable ${variable}.`);
  return spec;
}
