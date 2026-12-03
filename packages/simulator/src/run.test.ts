import { describe, expect, it } from "vitest";
import { syntheticRecords } from "./fixtures.js";
import { DEFAULTS, runScoreboard } from "./run.js";

const records = syntheticRecords();

describe("runScoreboard", () => {
  const board = runScoreboard(records, 7);

  it("gives the same numbers for the same seed", () => {
    expect(runScoreboard(records, 7)).toEqual(board);
  });

  it("changes when the seed changes", () => {
    expect(runScoreboard(records, 8)).not.toEqual(board);
  });

  it("injects the stated number of attacks", () => {
    const row = (type: string) => board.rows.find((r) => r.type === type);
    expect(row("tamper")?.injected).toBe(records.length * DEFAULTS.tamperFactors.length);
    expect(row("coordinate_shift")?.injected).toBe(records.length * DEFAULTS.shiftKm.length);
    expect(board.rows).toHaveLength(8);
  });

  it("accounts for every submission as rejected, reviewed or missed", () => {
    for (const r of board.rows) expect(r.rejected + r.review + r.missed).toBe(r.injected);
  });

  it("does not reject any genuine record", () => {
    expect(board.control.rejected).toBe(0);
    expect(board.control.records).toBe(records.length);
  });

  it("detects larger tampering at least as often as smaller tampering", () => {
    const rates = board.curves.tamper.map((p) => p.detected / p.injected);
    expect(rates[rates.length - 1] ?? 0).toBeGreaterThanOrEqual(rates[0] ?? 1);
  });

  it("catches a second unit for a plot that already has one", () => {
    const variant = board.ledger.find((v) => v.variant.startsWith("Propose a second unit"));
    expect(variant?.caught).toBe(variant?.injected);
  });

  it("records each double-claim variant", () => {
    const names = board.ledger.map((v) => v.variant);
    expect(names).toContain("Propose the same unit twice");
    expect(names).toContain("Issue a unit twice");
  });
});
