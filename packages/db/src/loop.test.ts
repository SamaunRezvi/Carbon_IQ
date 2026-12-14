import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import {
  actorOf,
  answerCounter,
  answerOffer,
  approveUnit,
  claimPurchase,
  createUser,
  decideSale,
  hagglesOf,
  issueForSale,
  journeys,
  listUnits,
  makeOffer,
  notificationsOf,
  resetDemoData,
  seedSurvey,
  signInWithGoogle,
  soldPlotCodes,
  soldPlotParties,
  submitPlot,
  takeAskingPrice,
  unitsForSale,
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

const check = (unitCode: string) => ({
  unitCode,
  measured: 950,
  method: "Diameter tape and laser height",
  measuredOn: "2026-01-05",
  notes: "",
});

describe("the selling loop, from submission to a confirmed sale", () => {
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
      { subject: "loop-0", email: "boss@loop-test.invalid", emailVerified: true, name: "Boss" },
      ["boss@loop-test.invalid"],
    );
    if (first.kind !== "ok") throw new Error("setup");
    admin = actorOf(first.user);
    id.admin = first.user.id;
    for (const role of ["landowner", "other", "auditor", "registry", "buyer"] as const) {
      const u = await createUser(db, admin, {
        email: `${role}@loop-test.invalid`,
        name: role,
        roles: [role === "other" ? "landowner" : role],
      });
      id[role] = u.id;
      who[role] = actorOf(u);
    }
  }, 60_000);
  afterAll(async () => {
    await db.close();
  });

  it("submits a plot in one step and counts the unit in tonnes of CO2e, as a prototype", async () => {
    const result = await submitPlot(db, actorFor("landowner"), {
      plotCode: "A1",
      priceBdt: 5000,
      shares: [],
      prototypeTonnes: 100,
    });
    expect(result.code).toBe("C6BD-M-000001");
    expect(result.validated).toBe(true);
    const unit = need((await listUnits(db)).find((u) => u.code === result.code));
    expect(unit.unit).toBe("tCO2e");
    expect(unit.quantity).toBeCloseTo(60, 5);
    expect(await kinds(db, idOf("auditor"))).toEqual(["unit.to_verify"]);
    expect(await kinds(db, idOf("admin"))).toEqual(["loop.submitted"]);
    expect(await kinds(db, idOf("buyer"))).toEqual([]);
  });

  it("lets the auditor approve in one step and the registry issue", async () => {
    await approveUnit(db, actorFor("auditor"), check("C6BD-M-000001"));
    expect(await kinds(db, idOf("registry"))).toEqual(["unit.verified"]);
    await issueForSale(db, actorFor("registry"), "C6BD-M-000001");
    expect(await kinds(db, idOf("buyer"))).toEqual(["sale.listed"]);
    const offers = await unitsForSale(db);
    expect(offers.map((o) => o.code)).toEqual(["C6BD-M-000001"]);
    expect(offers[0]?.priceBdt).toBe(5000);
  });

  it("holds the unit for one buyer, and only its landowner can answer", async () => {
    await expect(
      claimPurchase(db, actorFor("buyer"), { unitCode: "C6BD-M-000001", reference: "x" }),
    ).rejects.toThrow(/Agree a price/);
    const talk = await takeAskingPrice(db, actorFor("buyer"), "C6BD-M-000001", "Bangladesh");
    expect(talk.price).toBe(5000);
    expect(await kinds(db, idOf("landowner"))).toContain("haggle.agreed");
    expect(await unitsForSale(db)).toEqual([]);
    await expect(
      makeOffer(db, actorFor("other"), {
        unitCode: "C6BD-M-000001",
        price: 1,
        currency: "USD",
        country: "",
      }),
    ).rejects.toThrow();
    const bought = await claimPurchase(db, actorFor("buyer"), {
      unitCode: "C6BD-M-000001",
      reference: "bKash 01XXXXXXXXX, trx 8A1",
    });
    expect(await kinds(db, idOf("landowner"))).toContain("sale.paid");
    await expect(
      decideSale(db, actorFor("other"), { saleId: bought.saleId, received: true }),
    ).rejects.toThrow(/owner of this land/);
    await expect(
      decideSale(db, actorFor("buyer"), { saleId: bought.saleId, received: true }),
    ).rejects.toThrow();
    await decideSale(db, actorFor("landowner"), { saleId: bought.saleId, received: true });
    expect(await soldPlotCodes(db)).toEqual(["A1"]);
    expect(await soldPlotParties(db)).toEqual([
      { code: "A1", ownerId: idOf("landowner"), buyerId: idOf("buyer") },
    ]);
    expect(await kinds(db, idOf("buyer"))).toContain("sale.confirmed");
    expect(await kinds(db, idOf("admin"))).toContain("sale.confirmed");
    await expect(
      decideSale(db, actorFor("landowner"), { saleId: bought.saleId, received: true }),
    ).rejects.toThrow(/already answered/);
  });

  it("shows the administrator every step with who and when", async () => {
    const [row] = await journeys(db);
    expect(row?.steps.map((s) => s.done)).toEqual([true, true, true, true, true]);
    expect(row?.steps.every((s) => s.at !== null && s.by !== null)).toBe(true);
    expect(row?.sale?.status).toBe("confirmed");
  });

  it("frees the unit again when the landowner says the money did not arrive", async () => {
    const r = await submitPlot(db, actorFor("landowner"), {
      plotCode: "A2",
      priceBdt: 7000,
      shares: [{ recipient: "Village committee", share: 0.4 }],
      prototypeTonnes: 80,
    });
    await approveUnit(db, actorFor("auditor"), check(r.code));
    await issueForSale(db, actorFor("registry"), r.code);
    const talk = await makeOffer(db, actorFor("buyer"), {
      unitCode: r.code,
      price: 60,
      currency: "USD",
      country: "Norway",
    });
    await answerOffer(db, actorFor("landowner"), { haggleId: talk.haggleId, answer: "accept" });
    const bought = await claimPurchase(db, actorFor("buyer"), {
      unitCode: r.code,
      reference: "Wire ref 77",
    });
    await decideSale(db, actorFor("landowner"), { saleId: bought.saleId, received: false });
    expect((await unitsForSale(db)).map((o) => o.code)).toEqual([r.code]);
    expect(await soldPlotCodes(db)).toEqual(["A1"]);
    expect(await kinds(db, idOf("buyer"))).toContain("sale.declined");
  });

  it("lets a buyer and a landowner settle a price by offer and counter, and ends silent talks", async () => {
    const r = need((await unitsForSale(db))[0]);
    const offer = { unitCode: r.code, currency: "BDT" as const, country: "Bangladesh" };
    await expect(makeOffer(db, actorFor("buyer"), { ...offer, price: 0 })).rejects.toThrow();
    const first = await makeOffer(db, actorFor("buyer"), { ...offer, price: 6000 });
    expect(await kinds(db, idOf("landowner"))).toContain("haggle.offer");
    await expect(
      answerOffer(db, actorFor("other"), { haggleId: first.haggleId, answer: "accept" }),
    ).rejects.toThrow(/owner of this land/);
    await expect(
      answerCounter(db, actorFor("buyer"), { haggleId: first.haggleId, accept: true }),
    ).rejects.toThrow(/no longer waiting/);
    await answerOffer(db, actorFor("landowner"), {
      haggleId: first.haggleId,
      answer: "counter",
      price: 7500,
    });
    expect(await kinds(db, idOf("buyer"))).toContain("haggle.counter");
    await answerCounter(db, actorFor("buyer"), { haggleId: first.haggleId, accept: false });
    expect(await kinds(db, idOf("landowner"))).toContain("haggle.refused");
    expect((await unitsForSale(db)).map((o) => o.code)).toContain(r.code);

    const second = await makeOffer(db, actorFor("buyer"), { ...offer, price: 8000 });
    await answerOffer(db, actorFor("landowner"), { haggleId: second.haggleId, answer: "refuse" });
    expect((await unitsForSale(db)).map((o) => o.code)).toContain(r.code);

    const third = await makeOffer(db, actorFor("buyer"), { ...offer, price: 8000 });
    await db.query(
      "UPDATE haggle SET expires_at = now() - interval '1 minute' WHERE id::text = $1",
      [third.haggleId],
    );
    await expect(
      answerOffer(db, actorFor("landowner"), { haggleId: third.haggleId, answer: "accept" }),
    ).rejects.toThrow(/no longer waiting/);
    expect(await kinds(db, idOf("buyer"))).toContain("haggle.expired");
    expect((await unitsForSale(db)).map((o) => o.code)).toContain(r.code);

    const last = await makeOffer(db, actorFor("buyer"), { ...offer, price: 7000 });
    await answerOffer(db, actorFor("landowner"), {
      haggleId: last.haggleId,
      answer: "counter",
      price: 7200,
    });
    await answerCounter(db, actorFor("buyer"), { haggleId: last.haggleId, accept: true });
    const [view] = (await hagglesOf(db)).filter((h) => h.id === last.haggleId);
    expect(view?.agreedPrice).toBe(7200);
    expect(view?.events.map((e) => e.kind)).toEqual(["offer", "counter", "accepted_counter"]);
    const bought = await claimPurchase(db, actorFor("buyer"), {
      unitCode: r.code,
      reference: "trx 9",
    });
    await decideSale(db, actorFor("landowner"), { saleId: bought.saleId, received: false });
    expect((await unitsForSale(db)).map((o) => o.code)).toContain(r.code);
  });

  it("starts again from empty workspaces and keeps the accounts", async () => {
    await expect(resetDemoData(db, admin, "yes")).rejects.toThrow(/RESET/);
    await expect(resetDemoData(db, actorFor("landowner"), "RESET")).rejects.toThrow();
    const counts = await resetDemoData(db, admin, "RESET");
    expect(counts.units).toBe(2);
    expect(await listUnits(db)).toEqual([]);
    expect(await journeys(db)).toEqual([]);
    expect((await notificationsOf(db, idOf("buyer"))).items).toEqual([]);
    const again = await submitPlot(db, actorFor("landowner"), {
      plotCode: "A1",
      priceBdt: 5000,
      shares: [],
      prototypeTonnes: 100,
    });
    expect(again.code).toBe("C6BD-M-000001");
  });
});
