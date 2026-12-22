import { describe, expect, it } from "vitest";
import { fixation, SHORTCUT } from "./microalgae";
import { CO2_PER_C } from "./prototype-credit";

const base = { litres: 100, days: 10, productivity: 0.5, carbonFraction: 0.5, co2Fed: null };

describe("microalgae fixation", () => {
  it("applies biomass, carbon share and 44/12", () => {
    const f = fixation(base);
    expect(f?.biomassGrams).toBeCloseTo(500);
    expect(f?.carbonGrams).toBeCloseTo(250);
    expect(f?.co2Grams).toBeCloseTo(250 * CO2_PER_C);
    expect(f?.captured).toBeNull();
  });

  it("reports the share of the fed CO2 that was taken up", () => {
    const f = fixation({ ...base, co2Fed: 2000 });
    expect(f?.captured).toBeCloseTo((250 * CO2_PER_C) / 2000);
  });

  it("shows how far the 1.88 shortcut sits from the measured carbon share", () => {
    const f = fixation({ ...base, carbonFraction: 0.4 });
    expect(f?.shortcutCo2Grams).toBeCloseTo(500 * SHORTCUT);
    expect(f?.shortcutCo2Grams ?? 0).toBeGreaterThan(f?.co2Grams ?? 0);
  });

  it("refuses empty or impossible inputs", () => {
    expect(fixation({ ...base, litres: 0 })).toBeNull();
    expect(fixation({ ...base, carbonFraction: 1.2 })).toBeNull();
    expect(fixation({ ...base, productivity: Number.NaN })).toBeNull();
  });
});
