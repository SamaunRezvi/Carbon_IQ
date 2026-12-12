import { minimumForOwnBound } from "@carbon-iq/core";
import { describe, expect, it } from "vitest";
import { dashPlots } from "./dashboard-data";
import { report } from "./estimates";
import { measurementValue } from "./measurement-value";

describe("value of measurement", () => {
  const steps = measurementValue(dashPlots, report.level, 8);

  it("starts every site at its published bound", () => {
    for (const row of report.sites) {
      const start = steps.find((s) => s.site === row.site && s.measured === 0);
      expect(start).toBeDefined();
      expect(start?.haircut).toBeCloseTo(1 - Math.exp(-(row.quantile ?? 0)), 6);
    }
  });

  it("never narrows the bound before a site has enough plots of its own", () => {
    const own = minimumForOwnBound(report.level);
    for (const s of steps) {
      if (s.measured === 0 || s.measured >= own) continue;
      const start = steps.find((t) => t.site === s.site && t.measured === 0);
      expect(s.haircut).toBeGreaterThanOrEqual((start?.haircut ?? 0) - 1e-9);
    }
  });

  it("keeps shares between 0 and 1 and leaves plots aside to check against", () => {
    for (const s of steps) {
      expect(s.haircut).toBeGreaterThanOrEqual(0);
      expect(s.haircut).toBeLessThan(1);
      expect(s.coverage).toBeGreaterThanOrEqual(0);
      expect(s.coverage).toBeLessThanOrEqual(1);
      const plots = dashPlots.filter((p) => p.site === s.site).length;
      expect(s.measured).toBeLessThanOrEqual(plots - 4);
    }
  });

  it("repeats exactly for the same data", () => {
    expect(measurementValue(dashPlots, report.level, 8)).toEqual(steps);
  });
});
