import { describe, expect, it } from "vitest";
import { AGE_RANGE, band, biomassAt, logSpread, regionOf, soilAt } from "./growth";

describe("regional age curves", () => {
  it("reads the coast from the plot id and leaves the reference out", () => {
    expect(regionOf("ET1P1SP1")).toBe("East");
    expect(regionOf("CT2P3SP2")).toBe("Central");
    expect(regionOf("wt5p1sp1")).toBe("West");
    expect(regionOf("NT5P1SP1")).toBeNull();
  });

  it("follows the source tables", () => {
    // Table S2: y = a exp(bx); Table S3: y = a + bx.
    expect(biomassAt("West", 0)).toBeCloseTo(11.47, 6);
    expect(biomassAt("East", 20)).toBeCloseTo(26.32 * Math.exp(0.0233 * 20), 6);
    expect(biomassAt("Central", 40)).toBeCloseTo(79.634, 3);
    expect(soilAt("Central", 10)).toBeCloseTo(82.586, 6);
    expect(soilAt("West", 0)).toBe(115.5);
  });

  it("keeps to the ages the curves were fitted on", () => {
    expect(AGE_RANGE).toEqual([5, 42]);
  });

  it("measures the scatter around the curve on a log scale", () => {
    const on = [10, 20, 30].map((age) => ({ age, value: biomassAt("East", age) }));
    expect(logSpread("East", on)).toBeCloseTo(0, 9);
    const off = [
      { age: 10, value: biomassAt("East", 10) * Math.E },
      { age: 20, value: biomassAt("East", 20) / Math.E },
      { age: 30, value: biomassAt("East", 30) },
    ];
    // Two log ratios of 1 and one of 0 over one degree of freedom.
    expect(logSpread("East", off)).toBeCloseTo(Math.SQRT2, 9);
    expect(logSpread("East", on.slice(0, 2))).toBeNaN();
  });

  it("puts the band around the curve, wider as the scatter grows", () => {
    const [low, high] = band("West", 25, 0.2);
    const mid = biomassAt("West", 25);
    expect(low).toBeLessThan(mid);
    expect(high).toBeGreaterThan(mid);
    expect(low * high).toBeCloseTo(mid * mid, 6);
    const [wideLow] = band("West", 25, 0.4);
    expect(wideLow).toBeLessThan(low);
  });
});
