import { generateKeyPairSync, sign } from "node:crypto";
import { DomainError, signingText, type DeviceMessage } from "@carbon-iq/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import {
  acknowledgeAlert,
  actorOf,
  checkLedger,
  createStation,
  ingestReading,
  intakeSummary,
  issueUnit,
  ledgerOverview,
  listAlerts,
  listDevices,
  listUnits,
  planFeed,
  proposeUnit,
  purgeSimulated,
  recalibrateSite,
  recordConsent,
  recordFieldCheck,
  registerDevice,
  registerProject,
  rejectUnit,
  revalidateUnit,
  runFeeder,
  seedSurvey,
  testUser,
  unitDetail,
  verifyAudit,
  verifyUnit,
  type Actor,
  type SeedInput,
} from "./index.js";
import { memoryDb } from "./testing.js";

// Test fixture, not real data: two invented sites so the workflow can run end to end.
const FIXTURE: SeedInput = {
  source: {
    title: "Test fixture survey",
    attribution: "Test fixture",
    licence: "Test fixture",
    url: "fixture://survey",
    version: "1",
    retrievedAt: "2026-01-01",
  },
  plots: [
    ...["A1", "A2", "A3"].map((id, i) => ({
      id,
      site: "Fixture site A",
      region: "Fixture",
      stand: "plantation",
      position: "Middle",
      ageYears: 20 + i,
      surveyedAt: "2025-01-10",
      structureIndex: 1000 + i * 100,
      lon: 90 + i * 0.001,
      lat: 22,
      trees: [["Sonneratia apetala", 20, 12] as const],
    })),
    {
      id: "B1",
      site: "Fixture site B",
      region: "Fixture",
      stand: "plantation",
      position: "Seaside",
      ageYears: 15,
      surveyedAt: "2025-01-10",
      structureIndex: 800,
      lon: 91,
      lat: 22.1,
      trees: [],
    },
  ],
  estimates: {
    level: 0.9,
    model: "Fixture model.",
    target: "Fixture index.",
    sites: [
      {
        site: "Fixture site A",
        plots: 3,
        coverage: 0.95,
        medianHaircut: 0.4,
        quantile: -Math.log(0.6),
      },
      {
        site: "Fixture site B",
        plots: 1,
        coverage: 0.7,
        medianHaircut: 0.5,
        quantile: -Math.log(0.5),
      },
    ],
    plots: [
      { id: "A1", point: 1000, lower: 600 },
      { id: "A2", point: 1100, lower: 660 },
      { id: "A3", point: 1200, lower: 720 },
      { id: "B1", point: 900, lower: 450 },
    ],
  },
};

async function expectCode(run: Promise<unknown>, code: string): Promise<void> {
  try {
    await run;
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe(code);
    return;
  }
  expect.fail(`Expected ${code}`);
}

describe("platform workflow", () => {
  let db: Db;
  let landowner: Actor;
  let auditor: Actor;
  let registry: Actor;

  beforeAll(async () => {
    db = await memoryDb();
    await seedSurvey(db, FIXTURE);
    landowner = actorOf(await testUser(db, "landowner"));
    auditor = actorOf(await testUser(db, "auditor"));
    registry = actorOf(await testUser(db, "registry"));
  }, 60_000);

  afterAll(async () => {
    await db.close();
  });

  it("loads the survey once", async () => {
    expect((await seedSurvey(db, FIXTURE)).skipped).toBe(true);
  });

  it("takes a unit from proposal to verification, with the validation hash on the ledger", async () => {
    const project = await registerProject(db, landowner, {
      name: "Fixture project",
      plotCodes: ["A1", "A2"],
    });
    expect(project.code).toBe("PRJ-S-0001");
    const unit = await proposeUnit(db, landowner, { projectCode: project.code, plotCode: "A1" });
    expect(unit).toMatchObject({ ledger: "sandbox", validated: true });

    const detail = await unitDetail(db, unit.code);
    expect(detail?.quantity).toBeCloseTo(600);
    expect(detail?.events.map((e) => e.type)).toEqual(["unit.proposed", "unit.validated"]);
    expect(detail?.reports[0]?.hash).toBe(unit.reportHash);

    const check = await recordFieldCheck(db, auditor, {
      plotCode: "A1",
      value: 950,
      method: "Diameter tape and clinometer",
      measuredOn: "2026-11-20",
      notes: "",
      trees: [["Sonneratia apetala", 21, 12]],
    });
    await expectCode(
      verifyUnit(db, landowner, { unitCode: unit.code, fieldCheckId: check.id }),
      "FORBIDDEN",
    );
    await verifyUnit(db, auditor, { unitCode: unit.code, fieldCheckId: check.id });
    expect((await unitDetail(db, unit.code))?.state).toBe("verified");

    // A stand index can be reviewed but never issued.
    await expectCode(issueUnit(db, registry, unit.code), "NOT_CARBON_UNIT");
  });

  it("refuses a second open unit for the same plot and a plot claimed twice", async () => {
    await expectCode(
      proposeUnit(db, landowner, { projectCode: "PRJ-S-0001", plotCode: "A1" }),
      "PLOT_ALREADY_CREDITED",
    );
    await expectCode(
      registerProject(db, landowner, { name: "Again", plotCodes: ["A2"] }),
      "PLOT_ALREADY_CREDITED",
    );
  });

  it("records consent with benefit shares and refuses shares over the whole", async () => {
    const base = {
      projectCode: "PRJ-S-0001",
      plotCode: "A1",
      partyName: "Fixture party",
      partyRole: "owner" as const,
      status: "granted" as const,
      evidenceRef: "Fixture file 1",
      documentText: "Fixture consent text",
    };
    await recordConsent(db, landowner, {
      ...base,
      allocations: [{ recipient: "Fixture group", share: 0.6 }],
    });
    await expectCode(
      recordConsent(db, landowner, {
        ...base,
        allocations: [
          { recipient: "a", share: 0.7 },
          { recipient: "b", share: 0.5 },
        ],
      }),
      "INVALID_INPUT",
    );
    expect((await unitDetail(db, "C6BD-S-000001"))?.consent.status).toBe("granted");
  });

  it("holds a unit at a weak site until the auditor recalibrates it", async () => {
    const project = await registerProject(db, landowner, { name: "Weak site", plotCodes: ["B1"] });
    const unit = await proposeUnit(db, landowner, { projectCode: project.code, plotCode: "B1" });
    expect(unit.validated).toBe(false);
    await recordFieldCheck(db, auditor, {
      plotCode: "B1",
      value: 300,
      method: "Tape",
      measuredOn: "2026-11-21",
      notes: "",
      trees: [],
    });
    const recal = await recalibrateSite(db, auditor, "Fixture site B");
    expect(recal.before.coverage).toBe(0);
    expect(recal.after.haircut).toBeGreaterThan(recal.before.haircut);
    // The proposal holds the old quantity, so revalidation reports the mismatch.
    const again = await revalidateUnit(db, landowner, unit.code);
    expect(again.validated).toBe(false);
    await rejectUnit(db, auditor, {
      unitCode: unit.code,
      reason: "Quantity predates recalibration",
    });
    const fresh = await proposeUnit(db, landowner, { projectCode: project.code, plotCode: "B1" });
    expect(fresh.validated).toBe(true);
    const units = await listUnits(db, { ledger: "sandbox" });
    expect(units.find((u) => u.code === fresh.code)?.quantity).toBeCloseTo(300);
  });

  it("keeps both chains and the audit log verifiable", async () => {
    const ledger = await checkLedger(db, "sandbox");
    expect(ledger.verification.valid).toBe(true);
    expect(ledger.entries).toBeGreaterThan(3);
    const auditCheck = await verifyAudit(db);
    expect(auditCheck.valid).toBe(true);
    expect(auditCheck.entries).toBeGreaterThan(5);
  });

  it("summarises one ledger at a time for the public overview", async () => {
    const sandbox = await ledgerOverview(db, "sandbox");
    expect(sandbox.units.map((u) => u.state)).toEqual([
      "proposed",
      "validated",
      "verified",
      "issued",
      "authorized",
      "retired",
      "rejected",
    ]);
    expect(sandbox.units.find((u) => u.state === "rejected")?.count).toBe(1);
    expect(sandbox.consent.find((c) => c.status === "granted")?.count).toBe(1);
    expect(sandbox.benefitShares.length).toBe(1);
    expect(sandbox.check.verification.valid).toBe(true);
    expect(sandbox.entriesByDay.reduce((n, d) => n + d.count, 0)).toBe(sandbox.check.entries);
    expect(sandbox.lastRecalibration).not.toBeNull();
    // The rejected unit and the fresh one on plot B1 both show against their plot.
    const b1 = sandbox.plotStates.filter((p) => p.plot === "B1").map((p) => p.state);
    expect(b1).toContain("rejected");
    expect(b1.length).toBeGreaterThan(1);
    // Every entry is traced to a day, a plot and its event type, and the counts add up.
    expect(sandbox.entryPlots.reduce((n, e) => n + e.count, 0)).toBe(sandbox.check.entries);
    expect(sandbox.entryPlots.some((e) => e.plot === "B1" && e.type === "unit.rejected")).toBe(
      true,
    );
    expect(sandbox.plotConsent.filter((c) => c.status === "granted").length).toBe(1);
    // Sandbox work never shows on the main ledger.
    const main = await ledgerOverview(db, "main");
    expect(main.units.every((u) => u.count === 0)).toBe(true);
    expect(main.plotStates).toEqual([]);
    expect(main.entryPlots).toEqual([]);
    expect(main.plotConsent).toEqual([]);
    expect(main.consent.every((c) => c.count === 0)).toBe(true);
    expect(main.check.entries).toBe(0);
  });

  it("refuses a test identity on the main ledger", async () => {
    await db.query(
      "INSERT INTO project (code, name, owner_id, site_id, ledger) SELECT 'PRJ-M-0001', 'Main', $1, id, 'main' FROM site LIMIT 1",
      [landowner.id],
    );
    await db.query(
      "INSERT INTO project_plot (project_id, plot_id, ledger) SELECT p.id, pl.id, 'main' FROM project p, plot pl WHERE p.code = 'PRJ-M-0001' AND pl.code = 'A3'",
    );
    await expectCode(
      proposeUnit(db, landowner, { projectCode: "PRJ-M-0001", plotCode: "A3" }),
      "FORBIDDEN",
    );
  });
});

describe("readings", () => {
  let db: Db;
  let admin: Actor;
  let auditor: Actor;
  const { publicKey, privateKey } = generateKeyPairSync("ed25519");
  const now = new Date("2026-12-11T06:00:00Z");

  const send = (m: Partial<DeviceMessage>, key = privateKey) => {
    const message: DeviceMessage = {
      deviceId: "ST-REAL-1",
      seq: 0,
      observedAt: "2026-12-11T05:00:00Z",
      readings: [{ variable: "salinity", value: 18, unit: "PSU" }],
      ...m,
    };
    return ingestReading(
      db,
      { message, signature: sign(null, Buffer.from(signingText(message)), key).toString("base64") },
      now,
    );
  };

  beforeAll(async () => {
    db = await memoryDb();
    await seedSurvey(db, FIXTURE);
    admin = actorOf(await testUser(db, "admin"));
    auditor = actorOf(await testUser(db, "auditor"));
    await registerDevice(db, admin, {
      id: "ST-REAL-1",
      siteName: "Fixture site A",
      plotCode: "A1",
      label: "Fixture station",
      publicKey: publicKey.export({ format: "der", type: "spki" }).toString("base64"),
      variables: ["salinity"],
      origin: "device",
    });
  }, 60_000);

  afterAll(async () => {
    await db.close();
  });

  it("accepts a signed message and flags the missing calibration", async () => {
    const result = await send({});
    expect(result.status).toBe("accepted");
    if (result.status === "accepted") expect(result.anomalies[0]?.kind).toBe("calibration_missing");
  });

  it("refuses replays, forgeries and unknown devices, and raises critical alerts", async () => {
    expect(await send({})).toMatchObject({ status: "rejected", reason: "duplicate" });
    expect(await send({ seq: 0, observedAt: "2026-12-11T05:15:00Z" })).toMatchObject({
      reason: "replayed_sequence",
    });
    const other = generateKeyPairSync("ed25519").privateKey;
    expect(await send({ seq: 1, observedAt: "2026-12-11T05:15:00Z" }, other)).toMatchObject({
      reason: "bad_signature",
    });
    expect(await send({ deviceId: "NOPE-1" })).toMatchObject({ reason: "unknown_device" });
    expect(await ingestReading(db, { nonsense: true }, now)).toMatchObject({ reason: "malformed" });
    const alerts = await listAlerts(db, true);
    expect(
      alerts
        .filter((a) => a.severity === "critical")
        .map((a) => a.kind)
        .sort(),
    ).toEqual(["bad_signature", "duplicate", "replayed_sequence"]);
    const summary = await intakeSummary(db);
    expect(summary.accepted).toBe(1);
    expect(summary.rejected.reduce((s, r) => s + r.count, 0)).toBe(5);
  });

  it("lets an auditor acknowledge an alert with a note", async () => {
    const [alert] = await listAlerts(db, true);
    await expectCode(acknowledgeAlert(db, auditor, alert?.id ?? "", " "), "INVALID_INPUT");
    await acknowledgeAlert(db, auditor, alert?.id ?? "", "Checked the station log.");
    expect(
      (await listAlerts(db, false)).find((a) => a.id === alert?.id)?.acknowledgedAt,
    ).not.toBeNull();
  });

  it("feeds a simulated station through the same intake and purges it completely", async () => {
    await createStation(db, admin, {
      id: "ST-FEED-1",
      siteName: "Fixture site A",
      plotCode: "A2",
      label: "Station A2",
      variables: ["water_level", "salinity"],
    });
    const planned = await planFeed(db, admin, {
      deviceId: "ST-FEED-1",
      from: new Date("2026-12-10T06:00:00Z"),
      to: new Date("2026-12-11T05:45:00Z"),
      stepMinutes: 15,
      seed: 7,
    });
    expect(planned).toBe(96);
    const result = await runFeeder(
      db,
      async (body) => (await ingestReading(db, body, now)).status,
      now,
    );
    expect(result).toEqual({ sent: 96, outcomes: { accepted: 96 } });
    // The public view does not show where a device's data comes from.
    const devices = await listDevices(db);
    expect(devices.find((d) => d.id === "ST-FEED-1")).toMatchObject({
      messages: 96,
      openAlerts: 0,
    });
    expect(Object.keys(devices[0] ?? {})).not.toContain("origin");

    const purged = await purgeSimulated(db, admin);
    expect(purged.devices).toBe(1);
    expect(purged.messages).toBe(96);
    expect((await listDevices(db)).map((d) => d.id)).toEqual(["ST-REAL-1"]);
    expect((await verifyAudit(db)).valid).toBe(true);
  });

  it("only lets the administrator purge", async () => {
    await expectCode(purgeSimulated(db, auditor), "FORBIDDEN");
  });
});
