import { describe, expect, it } from "vitest";
import {
  FOOT,
  LAYOUT,
  dryingRows,
  fuelTonnes,
  plumeAmount,
  sizeText,
  smokeDarkness,
  type Size,
} from "./sizes";

const sizes = (): [string, Size][] =>
  Object.entries(LAYOUT).flatMap(([kiln, l]) => [
    [`${kiln} length`, l.length],
    [`${kiln} width`, l.width],
    [`${kiln} chimney`, l.chimney],
  ]);

describe("kiln sizes", () => {
  it("converts the published feet to metres", () => {
    expect(LAYOUT.zigzag.chimney.metres).toBeCloseTo(55 * 0.3048, 6);
    expect(LAYOUT.fck.chimney.metres).toBeCloseTo(36.576, 6);
    expect(LAYOUT.zigzag.length.metres).toBeCloseTo(76.2, 6);
    expect(LAYOUT.zigzag.width.metres).toBeCloseTo(24.384, 6);
    expect(FOOT).toBe(0.3048);
  });

  it("cites every published size and marks every other one as drawn", () => {
    for (const [name, s] of sizes()) {
      if (s.feet === null) expect(s.where, name).toBeNull();
      else {
        expect(s.where, name).toMatch(/^World Bank \(2011\), Report No\. 60155-BD, section/);
        expect(s.metres, name).toBeCloseTo(s.feet * FOOT, 9);
      }
    }
    // No source at hand sizes a tunnel kiln or the hybrid Hoffman kiln's chimney.
    expect(LAYOUT.tunnel.length.feet).toBeNull();
    expect(LAYOUT.tunnel.chimney.feet).toBeNull();
    expect(LAYOUT.hhk.chimney.feet).toBeNull();
  });

  it("writes sizes as published", () => {
    expect(sizeText(LAYOUT.zigzag.chimney)).toBe("55 ft (16.8 m)");
    expect(sizeText(LAYOUT.fck.chimney)).toBe("120 ft (36.6 m)");
    expect(sizeText(LAYOUT.tunnel.chimney)).toBe("drawn");
  });
});

describe("what the view draws from the simulation", () => {
  it("orders smoke darkness by the published particle figures", () => {
    expect(smokeDarkness("fck")).toBeGreaterThan(smokeDarkness("zigzag"));
    expect(smokeDarkness("zigzag")).toBeGreaterThan(smokeDarkness("hhk"));
    expect(smokeDarkness("hhk")).toBeGreaterThan(smokeDarkness("tunnel"));
    expect(smokeDarkness("fck")).toBeLessThanOrEqual(1);
  });

  it("draws no smoke without an emission and more for more", () => {
    expect(plumeAmount(0)).toBe(0);
    expect(plumeAmount(Number.NaN)).toBe(0);
    expect(plumeAmount(-5)).toBe(0);
    const typical = plumeAmount(2065);
    expect(typical).toBeGreaterThan(0.5);
    expect(typical).toBeLessThan(1);
    expect(plumeAmount(10_000)).toBeGreaterThan(typical);
    expect(plumeAmount(1e9)).toBe(1);
    expect(plumeAmount(0.001)).toBeGreaterThan(0);
  });

  it("lays out more drying rows for more bricks, within bounds", () => {
    expect(dryingRows(0)).toBe(0);
    expect(dryingRows(4_000_000)).toBe(12);
    expect(dryingRows(30_000_000)).toBeGreaterThan(dryingRows(4_000_000));
    expect(dryingRows(1e12)).toBe(24);
    expect(dryingRows(1)).toBe(2);
  });
});

describe("fuelTonnes", () => {
  it("turns the energy burned into tonnes at the calorific value", () => {
    // 10,000 GJ of natural gas at the IPCC default of 48.0 GJ a tonne.
    expect(fuelTonnes(10_000, 48)).toBeCloseTo(208.33, 2);
  });

  it("is 0 when the inputs do not run", () => {
    expect(fuelTonnes(0, 48)).toBe(0);
    expect(fuelTonnes(100, 0)).toBe(0);
    expect(fuelTonnes(Number.NaN, 48)).toBe(0);
  });
});
