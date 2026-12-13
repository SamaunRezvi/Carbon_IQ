import { describe, expect, it } from "vitest";
import { BULK_DENSITY_RANGE, soilOf } from "./soil";

describe("soilOf", () => {
  it("gives all five layers of a plot, with the published values", () => {
    const soil = soilOf("ET1P1SP1");
    expect(soil?.layers.map((l) => l.layer)).toEqual([1, 2, 3, 4, 5]);
    const top = soil?.layers[0];
    expect(top).toMatchObject({ top: 0, bottom: 10, coredTop: 0, coredBottom: 10 });
    expect(top?.sample).toMatchObject({ bulkDensity: 1.06, ashMass: 4.785, loi: 7.31 });
    expect(top?.sample?.loiFromWeights).toBeCloseTo(4.3, 6);
    expect(top?.sample?.agrees).toBe(false);
  });

  it("finds the reference file's figures in step with the weights", () => {
    const soil = soilOf("NT1P1SP1");
    const samples = soil?.layers.flatMap((l) => (l.sample === null ? [] : [l.sample])) ?? [];
    expect(samples.length).toBeGreaterThan(0);
    expect(samples.every((s) => s.agrees)).toBe(true);
  });

  it("marks layers without a kept sample and lists what was set aside", () => {
    const soil = soilOf("WT3P1SP3");
    expect(soil?.layers[4]?.sample).toBeNull();
    expect(soil?.setAside.map((s) => s.sampleId)).toContain("WT3P1SP3D5");
  });

  it("returns null for a plot without soil cores", () => {
    expect(soilOf("NOPLOT")).toBeNull();
  });

  it("spans the bulk densities of the kept samples", () => {
    const [low, high] = BULK_DENSITY_RANGE;
    expect(low).toBeGreaterThan(0);
    expect(high).toBeGreaterThan(low);
  });
});
