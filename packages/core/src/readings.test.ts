import { generateKeyPairSync, sign } from "node:crypto";
import { describe, expect, it } from "vitest";
import {
  FLATLINE_RUN,
  ReadingRejected,
  calibrate,
  checkIntegrity,
  detectAnomalies,
  parseSignedMessage,
  requireInRange,
  signingText,
  type DeviceMessage,
  type DeviceView,
  type Rejection,
  type SignedMessage,
} from "./readings.js";

const { publicKey, privateKey } = generateKeyPairSync("ed25519");
const publicB64 = publicKey.export({ format: "der", type: "spki" }).toString("base64");
const device: DeviceView = {
  id: "ST-01",
  publicKey: publicB64,
  variables: ["water_level", "salinity"],
  retired: false,
};
const now = new Date("2026-12-11T06:00:00Z");

function signed(message: Partial<DeviceMessage> = {}): SignedMessage {
  const m: DeviceMessage = {
    deviceId: "ST-01",
    seq: 10,
    observedAt: "2026-12-11T05:45:00Z",
    readings: [
      { variable: "water_level", value: 0.42, unit: "m" },
      { variable: "salinity", value: 18.5, unit: "PSU" },
    ],
    ...message,
  };
  return {
    message: m,
    signature: sign(null, Buffer.from(signingText(m)), privateKey).toString("base64"),
  };
}

function rejected(run: () => unknown): Rejection {
  try {
    run();
  } catch (error) {
    if (error instanceof ReadingRejected) return error.reason;
    throw error;
  }
  return expect.fail("Expected a rejection");
}

describe("integrity", () => {
  it("accepts a correctly signed, fresh, in-order message", () => {
    expect(
      checkIntegrity(signed(), device, { seq: 9, observedAt: "2026-12-11T05:30:00Z" }, now),
    ).toMatch(/^[0-9a-f]{64}$/);
  });

  it("refuses a message altered after signing", () => {
    const s = signed();
    const forged = { ...s, message: { ...s.message, seq: 11 } };
    expect(rejected(() => checkIntegrity(forged, device, null, now))).toBe("bad_signature");
  });

  it("refuses a message signed by another key", () => {
    const other = generateKeyPairSync("ed25519").publicKey.export({ format: "der", type: "spki" });
    expect(
      rejected(() =>
        checkIntegrity(signed(), { ...device, publicKey: other.toString("base64") }, null, now),
      ),
    ).toBe("bad_signature");
  });

  it("refuses replays, out-of-order, future and backdated messages", () => {
    const last = { seq: 10, observedAt: "2026-12-11T05:30:00Z" };
    expect(rejected(() => checkIntegrity(signed(), device, last, now))).toBe("replayed_sequence");
    expect(
      rejected(() =>
        checkIntegrity(signed({ seq: 11, observedAt: "2026-12-11T05:00:00Z" }), device, last, now),
      ),
    ).toBe("out_of_order");
    expect(
      rejected(() =>
        checkIntegrity(signed({ observedAt: "2026-12-11T07:00:00Z" }), device, null, now),
      ),
    ).toBe("future_timestamp");
    expect(
      rejected(() =>
        checkIntegrity(signed({ observedAt: "2026-11-01T00:00:00Z" }), device, null, now),
      ),
    ).toBe("backdated");
  });

  it("refuses a variable the device does not carry or a wrong unit", () => {
    const temp = signed({ readings: [{ variable: "air_temperature", value: 30, unit: "degC" }] });
    expect(rejected(() => checkIntegrity(temp, device, null, now))).toBe("unknown_variable");
    const unit = signed({ readings: [{ variable: "water_level", value: 42, unit: "cm" }] });
    expect(rejected(() => checkIntegrity(unit, device, null, now))).toBe("wrong_unit");
  });

  it("refuses a retired device and impossible values", () => {
    expect(rejected(() => checkIntegrity(signed(), { ...device, retired: true }, null, now))).toBe(
      "retired_device",
    );
    expect(
      rejected(() => {
        requireInRange(
          signed({ readings: [{ variable: "salinity", value: 400, unit: "PSU" }] }).message,
        );
      }),
    ).toBe("out_of_range");
  });

  it("refuses a malformed body", () => {
    expect(rejected(() => parseSignedMessage({ message: { deviceId: "x" } }))).toBe("malformed");
    expect(rejected(() => parseSignedMessage(null))).toBe("malformed");
    const s = signed();
    expect(parseSignedMessage(JSON.parse(JSON.stringify(s)))).toEqual(s);
  });
});

describe("calibration and anomalies", () => {
  const cal = {
    id: "7",
    offset: 0.05,
    scale: 1.1,
    performedAt: "2026-12-01T00:00:00Z",
    validUntil: "2027-06-01T00:00:00Z",
  };

  it("applies the calibration in force and flags a missing one", () => {
    const { values, anomalies } = calibrate(signed().message, { water_level: [cal] });
    expect(values[0]?.value).toBeCloseTo(0.42 * 1.1 + 0.05);
    expect(values[0]?.calibrationId).toBe("7");
    expect(values[1]?.value).toBe(18.5);
    expect(anomalies).toEqual([
      expect.objectContaining({ variable: "salinity", kind: "calibration_missing" }),
    ]);
  });

  it("flags an expired calibration", () => {
    const old = { ...cal, validUntil: "2026-12-05T00:00:00Z" };
    const { anomalies } = calibrate(signed().message, { water_level: [old], salinity: [old] });
    expect(anomalies.map((a) => a.kind)).toEqual(["calibration_expired", "calibration_expired"]);
  });

  it("flags a jump too large for the time since the last value", () => {
    const values = [{ variable: "salinity", raw: 30, value: 30, unit: "PSU", calibrationId: null }];
    const found = detectAnomalies("2026-12-11T05:45:00Z", values, {
      salinity: [{ observedAt: "2026-12-11T05:30:00Z", value: 18 }],
    });
    expect(found).toEqual([expect.objectContaining({ kind: "spike" })]);
    const later = detectAnomalies("2026-12-11T09:45:00Z", values, {
      salinity: [{ observedAt: "2026-12-11T05:30:00Z", value: 18 }],
    });
    expect(later).toEqual([]);
  });

  it("flags a stuck sensor", () => {
    const values = [{ variable: "salinity", raw: 18, value: 18, unit: "PSU", calibrationId: null }];
    const past = Array.from({ length: FLATLINE_RUN - 1 }, (_, i) => ({
      observedAt: new Date(Date.parse("2026-12-11T05:30:00Z") - i * 900_000).toISOString(),
      value: 18,
    }));
    expect(detectAnomalies("2026-12-11T05:45:00Z", values, { salinity: past })).toEqual([
      expect.objectContaining({ kind: "flatline" }),
    ]);
  });
});
