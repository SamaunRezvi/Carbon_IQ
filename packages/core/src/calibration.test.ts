import { describe, expect, it } from "vitest";
import {
  conformalQuantile,
  minimumForOwnBound,
  quantile,
  recalibrate,
  stratifiedSample,
  type MeasuredPlot,
} from "./calibration.js";

describe("quantiles", () => {
  it("interpolates like numpy", () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(quantile([5], 0.9)).toBe(5);
  });

  it("uses the finite-sample corrected level and never goes below zero", () => {
    const r = Array.from({ length: 19 }, (_, i) => i / 10);
    // ceil(20 * 0.9) / 19 = 18/19 of the way up the sorted list.
    expect(conformalQuantile(r, 0.9)).toBeCloseTo(quantile(r, 18 / 19));
    expect(conformalQuantile([-1, -2], 0.9)).toBe(0);
    expect(minimumForOwnBound(0.9)).toBe(19);
  });
});

describe("recalibration", () => {
  const plot = (i: number, point: number, observed: number): MeasuredPlot => ({
    plotId: `p${String(i)}`,
    point,
    observed,
  });

  it("leaves the bound alone with nothing measured", () => {
    const { before, after } = recalibrate(0.7, [], 0.9);
    expect(after).toEqual(before);
    expect(before.haircut).toBeCloseTo(1 - Math.exp(-0.7));
  });

  it("never narrows the bound from a few lucky plots", () => {
    const few = [plot(1, 100, 99), plot(2, 100, 101)];
    const { after } = recalibrate(0.7, few, 0.9);
    expect(after.quantile).toBe(0.7);
  });

  it("widens the bound when a few plots fall below it", () => {
    const few = [plot(1, 100, 30)];
    const { before, after } = recalibrate(0.7, few, 0.9);
    expect(before.coverage).toBe(0);
    expect(after.quantile).toBeCloseTo(Math.log(100 / 30));
    expect(after.coverage).toBe(1);
  });

  it("gives the site its own bound once enough plots are measured", () => {
    const many = Array.from({ length: 24 }, (_, i) => plot(i, 100, 90 + i));
    const { after } = recalibrate(0.7, many, 0.9);
    expect(after.quantile).toBeLessThan(0.7);
    expect(after.plots).toBe(24);
  });
});

describe("stratified sampling", () => {
  const candidates = [
    ...Array.from({ length: 6 }, (_, i) => ({ id: `L${String(i)}`, stratum: "Landward" })),
    ...Array.from({ length: 3 }, (_, i) => ({ id: `M${String(i)}`, stratum: "Middle" })),
    ...Array.from({ length: 3 }, (_, i) => ({ id: `S${String(i)}`, stratum: "Seaside" })),
  ];

  it("allocates in proportion to stratum size", () => {
    const pick = stratifiedSample(candidates, 4, 1);
    expect(pick.filter((c) => c.stratum === "Landward")).toHaveLength(2);
    expect(pick).toHaveLength(4);
  });

  it("repeats for the same seed and is bounded by the pool", () => {
    expect(stratifiedSample(candidates, 5, 9)).toEqual(stratifiedSample(candidates, 5, 9));
    expect(stratifiedSample(candidates, 50, 9)).toHaveLength(12);
  });
});
