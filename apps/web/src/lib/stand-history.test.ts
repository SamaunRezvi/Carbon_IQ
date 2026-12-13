import { describe, expect, it } from "vitest";
import { band } from "./growth";
import { standHistoryOf } from "./stand-history";

describe("stand history", () => {
  it("has no curve for the reference plots", () => {
    expect(standHistoryOf("NT5P1SP1")).toBeNull();
    expect(standHistoryOf("not a plot")).toBeNull();
  });

  it("gathers each coast's surveyed plots as plot means", () => {
    const counts = (["WT5P1SP1", "ET1P1SP1", "CT1P1SP1"] as const).map(
      (id) => standHistoryOf(id)?.points.length,
    );
    expect(counts).toEqual([25, 20, 24]);
  });

  it("places a subplot at its survey age with its own estimates", () => {
    const h = standHistoryOf("WT5P1SP1");
    expect(h).not.toBeNull();
    if (h === null) return;
    expect(h.region).toBe("West");
    expect(h.age).toBe(35);
    expect(h.surveyedAt).toBe("2020-02-28");
    expect(h.biomass).toBeGreaterThan(0);
    expect(Number.isFinite(h.spread)).toBe(true);
  });

  it("puts most surveyed plots inside the 90% band", () => {
    for (const id of ["WT5P1SP1", "ET1P1SP1", "CT1P1SP1"]) {
      const h = standHistoryOf(id);
      if (h === null) throw new Error(id);
      const inside = h.points.filter((p) => {
        const [low, high] = band(h.region, p.age, h.spread);
        return p.biomass >= low && p.biomass <= high;
      }).length;
      expect(inside / h.points.length).toBeGreaterThanOrEqual(0.8);
    }
  });
});
