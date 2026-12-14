import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import {
  actorOf,
  createUser,
  notificationsOf,
  proposeUnit,
  recordFieldCheck,
  registerProject,
  rejectUnit,
  seedSurvey,
  signInWithGoogle,
  verifyUnit,
  type Actor,
  type SeedInput,
} from "./index.js";
import { memoryDb } from "./testing.js";

// Test fixture, not real data: one invented site so a unit can move through its steps.
const FIXTURE: SeedInput = {
  source: {
    title: "Test fixture survey",
    attribution: "Test fixture",
    licence: "Test fixture",
    url: "fixture://survey",
    version: "1",
    retrievedAt: "2026-01-01",
  },
  plots: ["A1", "A2"].map((id, i) => ({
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
  estimates: {
    level: 0.9,
    model: "Fixture model.",
    target: "Fixture index.",
    sites: [
      {
        site: "Fixture site A",
        plots: 2,
        coverage: 0.95,
        medianHaircut: 0.4,
        quantile: -Math.log(0.6),
      },
    ],
    plots: [
      { id: "A1", point: 1000, lower: 600 },
      { id: "A2", point: 1100, lower: 660 },
    ],
  },
};

const kinds = async (db: Db, id: string): Promise<string[]> =>
  (await notificationsOf(db, id)).items.map((i) => i.kind);

describe("notices along a unit's way (real people, main ledger)", () => {
  let db: Db;
  let admin: Actor;
  const id: Record<string, string> = {};
  const who: Record<string, Actor> = {};

  beforeAll(async () => {
    db = await memoryDb();
    await seedSurvey(db, FIXTURE);
    const first = await signInWithGoogle(
      db,
      { subject: "flow-0", email: "boss@flow-test.invalid", emailVerified: true, name: "Boss" },
      ["boss@flow-test.invalid"],
    );
    if (first.kind !== "ok") throw new Error("setup");
    admin = actorOf(first.user);
    id.admin = first.user.id;
    for (const role of ["landowner", "auditor", "registry", "regulator", "buyer"] as const) {
      const u = await createUser(db, admin, {
        email: `${role}@flow-test.invalid`,
        name: role,
        roles: [role],
      });
      id[role] = u.id;
      who[role] = actorOf(u);
    }
  }, 60_000);
  afterAll(async () => {
    await db.close();
  });

  it("tells the auditors, then the registry and the owner, and keeps others out", async () => {
    const project = await registerProject(db, who.landowner as Actor, {
      name: "Flow project",
      plotCodes: ["A1", "A2"],
    });
    const unit = await proposeUnit(db, who.landowner as Actor, {
      projectCode: project.code,
      plotCode: "A1",
    });
    expect(unit.ledger).toBe("main");
    expect(await kinds(db, id.auditor as string)).toEqual(["unit.to_verify"]);
    for (const other of ["landowner", "registry", "regulator", "buyer", "admin"])
      expect(await kinds(db, id[other] as string)).toEqual([]);

    const check = await recordFieldCheck(db, who.auditor as Actor, {
      plotCode: "A1",
      value: 950,
      method: "Diameter tape",
      measuredOn: "2026-11-20",
      notes: "",
      trees: [["Sonneratia apetala", 21, 12]],
    });
    await verifyUnit(db, who.auditor as Actor, { unitCode: unit.code, fieldCheckId: check.id });
    expect(await kinds(db, id.registry as string)).toEqual(["unit.verified"]);
    expect(await kinds(db, id.landowner as string)).toEqual(["unit.verified"]);
    expect(await kinds(db, id.auditor as string)).toEqual(["unit.to_verify"]);
    expect(await kinds(db, id.regulator as string)).toEqual([]);
    expect(await kinds(db, id.buyer as string)).toEqual([]);

    await rejectUnit(db, who.registry as Actor, {
      unitCode: unit.code,
      reason: "Boundary unclear",
    });
    const owner = await notificationsOf(db, id.landowner as string);
    expect(owner.items[0]).toMatchObject({
      kind: "unit.rejected",
      params: { code: unit.code, reason: "Boundary unclear" },
    });
    expect(await kinds(db, id.buyer as string)).toEqual([]);
  });
});
