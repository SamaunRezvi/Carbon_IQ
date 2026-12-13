import { describe, expect, it } from "vitest";
import {
  BULK_DENSITY_RANGE,
  layerCarbon,
  layerStock,
  organicCarbonPercent,
  soilCarbonByPlot,
  soilOf,
} from "./soil";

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

describe("soil carbon", () => {
  it("follows equation 1 of the paper", () => {
    expect(organicCarbonPercent(7.59)).toBeCloseTo(0.1109 * 7.59 ** 2 - 0.4383 * 7.59 + 0.3453, 12);
    expect(organicCarbonPercent(7.59)).toBeCloseTo(3.4073, 4);
  });

  it("turns a layer into Mg C per hectare from bulk density, depth and percent", () => {
    // 0.66 g cm-3 over 10 cm is 6.6 g cm-2, which is 660 Mg ha-1 of soil; 3.4073% of that.
    expect(layerStock(0.66, 10, 3.4073)).toBeCloseTo(22.488, 3);
  });

  it("sums a full core to 1 m and uses the published loss on ignition", () => {
    const soil = soilOf("CT1P1SP2");
    expect(soil?.sampled).toBe(5);
    expect(soil?.carbon.total).toBeCloseTo(92.139, 3);
    expect(soil?.carbon.keptDepth).toBe(100);
    expect(soil?.layers[0]?.sample?.carbon.stock).toBeCloseTo(22.488, 2);
  });

  it("gives no 1 m total when a layer is missing", () => {
    const soil = soilOf("WT3P1SP3");
    expect(soil?.carbon.total).toBeNull();
    expect(soil?.carbon.kept).toBeCloseTo(128.821, 3);
    expect(soil?.carbon.keptDepth).toBe(75);
  });

  it("counts a layer as zero where the equation falls below zero", () => {
    const soil = soilOf("CT1P2SP1");
    const top = soil?.layers[0]?.sample?.carbon;
    expect(organicCarbonPercent(2.475)).toBeLessThan(0);
    expect(top).toMatchObject({ percent: 0, floored: true, stock: 0, beyondFit: false });
    expect(soil?.carbon.floored).toBeGreaterThanOrEqual(1);
  });

  it("flags loss on ignition beyond the fitted range but still estimates it", () => {
    const c = layerCarbon(7.59, 0.66, 10);
    expect(c.beyondFit).toBe(true);
    expect(c.stock).toBeCloseTo(22.488, 2);
    expect(layerCarbon(6.8, 1, 10).beyondFit).toBe(false);
  });

  it("gives no estimate where the equation exceeds the organic matter itself", () => {
    const c = layerCarbon(15, 1, 25);
    expect(c.equation).toBeGreaterThan(15);
    expect(c).toMatchObject({ percent: null, stock: null });
    const soil = soilOf("NT5P1SP1");
    expect(soil?.carbon.impossible).toBe(1);
    expect(soil?.carbon.total).toBeNull();
  });

  it("lists every plot with kept samples once", () => {
    const all = soilCarbonByPlot();
    expect(all).toHaveLength(238);
    expect(new Set(all.map((p) => p.id)).size).toBe(238);
    // 86 full cores, less one with a layer the equation cannot estimate.
    expect(all.filter((p) => p.carbon.total !== null).length).toBe(85);
  });
});
