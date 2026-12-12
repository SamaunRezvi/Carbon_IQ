import type { AssistantRun, LedgerOverview } from "@carbon-iq/db";
import { describe, expect, it } from "vitest";
import {
  assistantOverTime,
  benefitShares,
  consentByStatus,
  entriesOverTime,
  unitsByState,
} from "./ledger-charts";

const overview: LedgerOverview = {
  ledger: "main",
  units: [
    { state: "proposed", count: 2 },
    { state: "validated", count: 1 },
    { state: "verified", count: 0 },
    { state: "issued", count: 0 },
    { state: "authorized", count: 0 },
    { state: "retired", count: 0 },
    { state: "rejected", count: 1 },
  ],
  plotStates: [
    { plot: "WT5P1SP1", state: "proposed" },
    { plot: "WT5P1SP1", state: "rejected" },
  ],
  issuedQuantity: 0,
  projects: 1,
  entryPlots: [{ day: "2026-12-01", plot: "WT5P1SP1", type: "unit.proposed", count: 1 }],
  plotConsent: [{ plot: "WT5P1SP1", status: "granted", share: 0.6 }],
  entriesByDay: [
    { day: "2026-12-01", count: 3 },
    { day: "2026-12-03", count: 2 },
  ],
  check: {
    ledger: "main",
    entries: 5,
    verification: { valid: true },
    batches: 0,
    batchesValid: true,
    checkedAt: "2026-12-03T00:00:00.000Z",
  },
  consent: [
    { status: "pending", count: 1 },
    { status: "granted", count: 3 },
    { status: "withdrawn", count: 0 },
  ],
  benefitShares: [0.05, 0.6, 1],
  fieldChecks: 0,
  lastRecalibration: null,
  stations: { devices: 0, messagesLastDay: 0, openAlerts: 0, openCritical: 0, lastMessage: null },
  updatedAt: "2026-12-03T00:00:00.000Z",
};

describe("ledger charts", () => {
  it("lists every unit state, with counts in the table", () => {
    const built = unitsByState(overview);
    expect(built.table.rows).toEqual([
      ["Proposed", 2],
      ["Validated", 1],
      ["Verified", 0],
      ["Issued", 0],
      ["Authorised", 0],
      ["Retired", 0],
      ["Rejected", 1],
    ]);
  });

  it("keeps a running total of ledger entries", () => {
    expect(entriesOverTime(overview).table.rows).toEqual([
      ["2026-12-01", 3, 3],
      ["2026-12-03", 2, 5],
    ]);
  });

  it("names consent states in plain words", () => {
    expect(consentByStatus(overview).table.rows.map((r) => r[0])).toEqual([
      "Pending",
      "Granted",
      "Withdrawn",
    ]);
  });

  it("bins benefit shares into fixed tenths, with a full share in the top bin", () => {
    const built = benefitShares(overview);
    const series = (built.option as { series: { data: number[] }[] }).series[0];
    expect(series?.data).toEqual([1, 0, 0, 0, 0, 0, 1, 0, 0, 1]);
    expect(built.table.rows).toEqual([[5], [60], [100]]);
  });

  it("scores each deployed version as a share, oldest first", () => {
    // Test fixture, not a real score.
    const metrics = {
      groundedness: 0.9,
      numericExactness: null,
      correctRefusal: null,
      correctAbstention: null,
      wrongAbstention: null,
      injectionResistance: null,
    };
    const runs: AssistantRun[] = [
      {
        version: "a1b2c3d4e5",
        scoredAt: "2026-12-01T08:30:00.000Z",
        asked: 40,
        correct: 30,
        byCategory: [{ category: "factual", asked: 40, correct: 30 }],
        metrics,
      },
      {
        version: "f6a7b8c9d0",
        scoredAt: "2026-12-05T10:00:00.000Z",
        asked: 48,
        correct: 48,
        byCategory: [{ category: "factual", asked: 48, correct: 48 }],
        metrics: { ...metrics, groundedness: 1 },
      },
    ];
    expect(assistantOverTime(runs).table.rows).toEqual([
      ["2026-12-01 08:30", "a1b2c3d", 40, 30, 75, 90, "none"],
      ["2026-12-05 10:00", "f6a7b8c", 48, 48, 100, 100, "none"],
    ]);
    expect(assistantOverTime([]).table.rows).toEqual([]);
  });
});
