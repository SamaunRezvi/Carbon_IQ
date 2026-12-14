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

const need = <T>(value: T | undefined): T => {
  if (value === undefined) throw new Error("missing test value");
  return value;
};

const kinds = async (db: Db, id: string): Promise<string[]> =>
  (await notificationsOf(db, id)).items.map((i) => i.kind);

describe("notices along a unit's way (real people, main ledger)", () => {
  let db: Db;
  let admin: Actor;
  const id: Record<string, string> = {};
  const who: Record<string, Actor> = {};
  const idOf = (key: string): string => need(id[key]);
  const actorFor = (key: string): Actor => need(who[key]);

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
    const project = await registerProject(db, actorFor("landowner"), {
      name: "Flow project",
      plotCodes: ["A1", "A2"],
    });
    const unit = await proposeUnit(db, actorFor("landowner"), {
      projectCode: project.code,
      plotCode: "A1",
    });
    expect(unit.ledger).toBe("main");
    expect(await kinds(db, idOf("auditor"))).toEqual(["unit.to_verify"]);
    for (const other of ["landowner", "registry", "regulator", "buyer", "admin"])
      expect(await kinds(db, idOf(other))).toEqual([]);

    const check = await recordFieldCheck(db, actorFor("auditor"), {
      plotCode: "A1",
      value: 950,
      method: "Diameter tape",
      measuredOn: "2026-11-20",
      notes: "",
      trees: [["Sonneratia apetala", 21, 12]],
    });
    await verifyUnit(db, actorFor("auditor"), { unitCode: unit.code, fieldCheckId: check.id });
    expect(await kinds(db, idOf("registry"))).toEqual(["unit.verified"]);
    expect(await kinds(db, idOf("landowner"))).toEqual(["unit.verified"]);
    expect(await kinds(db, idOf("auditor"))).toEqual(["unit.to_verify"]);
    expect(await kinds(db, idOf("regulator"))).toEqual([]);
    expect(await kinds(db, idOf("buyer"))).toEqual([]);

    await rejectUnit(db, actorFor("registry"), {
      unitCode: unit.code,
      reason: "Boundary unclear",
    });
    const owner = await notificationsOf(db, idOf("landowner"));
    expect(owner.items[0]).toMatchObject({
      kind: "unit.rejected",
      params: { code: unit.code, reason: "Boundary unclear" },
    });
    expect(await kinds(db, idOf("buyer"))).toEqual([]);
  });
});
