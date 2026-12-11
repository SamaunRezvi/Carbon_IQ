import { describe, expect, it } from "vitest";
import type { Json } from "./canonical.js";
import {
  authorizeUnit,
  issueUnit,
  parseUnitEvent,
  proposeUnit,
  rejectUnit,
  replay,
  retireUnit,
  validateUnit,
  verifyUnit,
  type Estimate,
  type UnitEvent,
} from "./credits.js";
import { DomainError, type DomainErrorCode } from "./errors.js";

const carbon: Estimate = { point: 100, lower: 62, level: 0.9, unit: "tCO2e" };
const index: Estimate = { point: 100, lower: 62, level: 0.9, unit: "index" };

function proposed(estimate: Estimate = carbon, unitId = "u1"): UnitEvent {
  return proposeUnit(replay([]), { unitId, plotId: "p1", estimate, estimateRef: "est-1" });
}

const HASH = "a".repeat(64);

/** Proposed, validated and verified by auditor "v1", ready to issue. */
function ready(estimate: Estimate = carbon): UnitEvent[] {
  const events: UnitEvent[] = [proposed(estimate)];
  events.push(validateUnit(replay(events), "u1", HASH));
  events.push(
    verifyUnit(replay(events), { unitId: "u1", verifiedBy: "v1", fieldCheckRef: "fc-1" }),
  );
  return events;
}

function expectCode(action: () => unknown, code: DomainErrorCode): void {
  try {
    action();
  } catch (error) {
    expect(error).toBeInstanceOf(DomainError);
    expect((error as DomainError).code).toBe(code);
    return;
  }
  expect.fail(`Expected DomainError ${code}`);
}

describe("proposing a unit", () => {
  it("credits the lower bound and never the point estimate", () => {
    expect(proposed()).toMatchObject({ type: "unit.proposed", quantity: 62 });
  });

  it("refuses a bound below the minimum confidence level", () => {
    expectCode(() => proposed({ ...carbon, level: 0.8 }), "LEVEL_TOO_LOW");
  });

  it("refuses a lower bound above the point estimate or below zero", () => {
    expectCode(() => proposed({ ...carbon, lower: 120 }), "INVALID_INPUT");
    expectCode(() => proposed({ ...carbon, lower: -1 }), "INVALID_INPUT");
  });

  it("refuses a bound that leaves nothing to credit", () => {
    expectCode(() => proposed({ ...carbon, lower: 0 }), "INVALID_INPUT");
  });

  it("refuses a unit id that already exists", () => {
    const states = replay([proposed()]);
    expectCode(
      () => proposeUnit(states, { unitId: "u1", plotId: "p1", estimate: carbon, estimateRef: "e" }),
      "DUPLICATE_UNIT",
    );
  });
});

describe("one unit per plot", () => {
  const second = (states: ReturnType<typeof replay>, plotId = "p1") =>
    proposeUnit(states, { unitId: "u2", plotId, estimate: carbon, estimateRef: "e" });

  it("refuses a second unit for a plot that already has one", () => {
    expectCode(() => second(replay([proposed()])), "PLOT_ALREADY_CREDITED");
  });

  it("still refuses after the unit is issued and retired", () => {
    const events = ready();
    events.push(issueUnit(replay(events), "u1", "c1", "r1"));
    events.push(retireUnit(replay(events), "u1", "buyer"));
    expectCode(() => second(replay(events)), "PLOT_ALREADY_CREDITED");
  });

  it("allows a new unit once the earlier one was rejected", () => {
    const first = proposed();
    const rejected = rejectUnit(replay([first]), "u1", "evidence incomplete");
    expect(second(replay([first, rejected]))).toMatchObject({ unitId: "u2" });
  });

  it("allows units for different plots", () => {
    expect(second(replay([proposed()]), "p2")).toMatchObject({ plotId: "p2" });
  });

  it("refuses a ledger that proposes two units for one plot when it is replayed", () => {
    const other = proposeUnit(replay([]), {
      unitId: "u2",
      plotId: "p1",
      estimate: carbon,
      estimateRef: "e",
    });
    expectCode(() => replay([proposed(), other]), "PLOT_ALREADY_CREDITED");
  });
});

describe("unit lifecycle", () => {
  it("moves from proposed through validation, verification and issue to retired", () => {
    const events = ready();
    events.push(issueUnit(replay(events), "u1", "consent-1", "r1"));
    events.push(retireUnit(replay(events), "u1", "buyer-1"));
    expect(replay(events).get("u1")?.status).toBe("retired");
  });

  it("can authorize an issued unit for transfer before it is retired", () => {
    const events = ready();
    events.push(issueUnit(replay(events), "u1", "consent-1", "r1"));
    events.push(
      authorizeUnit(replay(events), {
        unitId: "u1",
        letterRef: "LoA-1",
        correspondingAdjustment: "first transfer",
      }),
    );
    expect(replay(events).get("u1")?.status).toBe("authorized");
    events.push(retireUnit(replay(events), "u1", "buyer-1"));
    expect(replay(events).get("u1")?.status).toBe("retired");
  });

  it("will not skip validation or verification", () => {
    expectCode(() => issueUnit(replay([proposed()]), "u1", "c", "r1"), "INVALID_TRANSITION");
    const validated = [proposed()];
    validated.push(validateUnit(replay(validated), "u1", HASH));
    expectCode(() => issueUnit(replay(validated), "u1", "c", "r1"), "INVALID_TRANSITION");
  });

  it("refuses a report hash that is not a SHA-256 digest", () => {
    expectCode(() => validateUnit(replay([proposed()]), "u1", "abc"), "INVALID_INPUT");
  });

  it("will not let the verifier issue the same unit", () => {
    expectCode(() => issueUnit(replay(ready()), "u1", "c", "v1"), "SAME_PERSON");
  });

  it("blocks a second issue of the same unit", () => {
    const events = ready();
    events.push(issueUnit(replay(events), "u1", "consent-1", "r1"));
    expectCode(() => issueUnit(replay(events), "u1", "consent-1", "r1"), "INVALID_TRANSITION");
  });

  it("blocks reuse of a retired unit", () => {
    const events = ready();
    events.push(issueUnit(replay(events), "u1", "c", "r1"));
    events.push(retireUnit(replay(events), "u1", "b"));
    expectCode(() => issueUnit(replay(events), "u1", "c", "r1"), "INVALID_TRANSITION");
    expectCode(() => retireUnit(replay(events), "u1", "b"), "INVALID_TRANSITION");
    expectCode(
      () =>
        authorizeUnit(replay(events), {
          unitId: "u1",
          letterRef: "l",
          correspondingAdjustment: "c",
        }),
      "INVALID_TRANSITION",
    );
  });

  it("will not issue without a consent record", () => {
    expectCode(() => issueUnit(replay(ready()), "u1", "  ", "r1"), "MISSING_CONSENT");
  });

  it("will not issue a unit that is an index and not carbon", () => {
    expectCode(() => issueUnit(replay(ready(index)), "u1", "c", "r1"), "NOT_CARBON_UNIT");
  });

  it("will not retire a unit that was never issued, or touch an unknown unit", () => {
    expectCode(() => retireUnit(replay(ready()), "u1", "b"), "INVALID_TRANSITION");
    expectCode(() => issueUnit(replay([]), "nope", "c", "r1"), "UNKNOWN_UNIT");
  });

  it("allows rejecting a unit under review but not an issued one", () => {
    const events = ready();
    expect(rejectUnit(replay(events), "u1", "bad data")).toMatchObject({ type: "unit.rejected" });
    events.push(issueUnit(replay(events), "u1", "c", "r1"));
    expectCode(() => rejectUnit(replay(events), "u1", "late"), "INVALID_TRANSITION");
  });
});

describe("replaying ledger payloads", () => {
  it("rebuilds the same events from their stored form", () => {
    const events = ready();
    events.push(issueUnit(replay(events), "u1", "consent-1", "r1"));
    events.push(
      authorizeUnit(replay(events), { unitId: "u1", letterRef: "l", correspondingAdjustment: "c" }),
    );
    const restored = events.map((event) =>
      parseUnitEvent(JSON.parse(JSON.stringify(event)) as Json),
    );
    expect(restored).toEqual(events);
  });

  it("refuses a payload with an unknown type or a missing field", () => {
    expectCode(() => parseUnitEvent({ type: "unit.minted", unitId: "u1" }), "INVALID_INPUT");
    expectCode(() => parseUnitEvent({ type: "unit.issued", unitId: "u1" }), "INVALID_INPUT");
    expectCode(() => parseUnitEvent([1, 2]), "INVALID_INPUT");
  });

  it("refuses a history in which a unit is issued twice", () => {
    const events = ready();
    const issued = issueUnit(replay(events), "u1", "c", "r1");
    expectCode(() => replay([...events, issued, issued]), "INVALID_TRANSITION");
  });

  it("refuses a history in which the verifier issued the unit", () => {
    const events = ready();
    const issued: UnitEvent = {
      type: "unit.issued",
      unitId: "u1",
      consentRef: "c",
      issuedBy: "v1",
    };
    expectCode(() => replay([...events, issued]), "SAME_PERSON");
  });
});
