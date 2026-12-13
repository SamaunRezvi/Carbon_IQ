import { describe, expect, it } from "vitest";
import type { WaterRegime } from "@carbon-iq/simulator/emissions";
import {
  MAX_DRAWN_HA,
  canopyCover,
  fieldSide,
  headsShown,
  methaneRatio,
  plantHeight,
  waterAt,
} from "./season";

const STEPS = 400;
const days = (): number[] => Array.from({ length: STEPS + 1 }, (_, i) => i / STEPS);

/** Spans of the growing season (before the end-season drainage) without standing water. */
function dryPeriods(regime: WaterRegime): number {
  let periods = 0;
  let wasDry = false;
  for (const t of days()) {
    if (t >= 0.9) break;
    const w = waterAt(regime, t);
    const dry = w.depth <= 0;
    if (dry && !wasDry) periods += 1;
    wasDry = dry;
  }
  return periods;
}

describe("water through the season keeps to the Table 5.12 definitions", () => {
  it("keeps a continuously flooded field under water until the end-season drainage", () => {
    expect(dryPeriods("continuous")).toBe(0);
    expect(waterAt("continuous", 0.95).depth).toBe(0);
  });

  it("drains a single-drainage field exactly once in the season", () => {
    expect(dryPeriods("single-drainage")).toBe(1);
  });

  it("drains a multiple-drainage field more than once", () => {
    expect(dryPeriods("multiple-drainage")).toBeGreaterThan(1);
  });

  it("never raises a rainfed field above 50 cm", () => {
    for (const t of days()) expect(waterAt("rainfed", t).depth).toBeLessThanOrEqual(0.5);
  });

  it("keeps deep water above 50 cm for a significant part of the season", () => {
    const deep = days().filter((t) => waterAt("deep-water", t).depth > 0.5).length;
    expect(deep / days().length).toBeGreaterThan(0.3);
  });

  it("dries a drought-prone field to cracked ground during the season", () => {
    expect(days().some((t) => t < 0.9 && waterAt("drought-prone", t).ground === "cracked")).toBe(
      true,
    );
  });
});

describe("plants", () => {
  it("grow from seedlings to about a metre", () => {
    expect(plantHeight("continuous", 0)).toBeCloseTo(0.22);
    expect(plantHeight("continuous", 1)).toBeCloseTo(1.02);
  });

  it("keep deep-water rice above the flood", () => {
    for (const t of days()) {
      expect(plantHeight("deep-water", t)).toBeGreaterThan(waterAt("deep-water", t).depth);
    }
  });

  it("close the canopy and head out late in the season", () => {
    expect(canopyCover(0)).toBeLessThan(0.5);
    expect(canopyCover(1)).toBe(1);
    expect(headsShown(0.3)).toBe(0);
    expect(headsShown(1)).toBe(1);
  });
});

describe("methaneRatio", () => {
  it("is 1 for a field emitting exactly the baseline", () => {
    const ha = 2;
    const season = 120;
    const tonnes = (0.85 * ha * season * 28) / 1000;
    expect(methaneRatio(tonnes, ha, season, 0.85, 28)).toBeCloseTo(1);
  });

  it("is 0 when the inputs do not run", () => {
    expect(methaneRatio(0, 1, 120, 0.85, 28)).toBe(0);
    expect(methaneRatio(5, 0, 120, 0.85, 28)).toBe(0);
    expect(methaneRatio(Number.NaN, 1, 120, 0.85, 28)).toBe(0);
  });
});

describe("fieldSide", () => {
  it("draws the entered area as a square, up to the largest drawn", () => {
    expect(fieldSide(1)).toBeCloseTo(100);
    expect(fieldSide(MAX_DRAWN_HA * 4)).toBeCloseTo(Math.sqrt(MAX_DRAWN_HA * 10_000));
  });
});
