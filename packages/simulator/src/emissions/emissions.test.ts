import { describe, expect, it } from "vitest";
import { Rng } from "../prng.js";
import {
  AMENDMENT_FACTOR,
  EXAMPLE,
  FUEL_DATA,
  GWP,
  KILN_COAL,
  MANGROVE_CARBON,
  MANGROVE_GROWTH,
  MANGROVE_ROOT_RATIO,
  MANGROVE_SOIL,
  PRE_SEASON_FACTOR,
  RICE_BASELINE,
  SOURCES,
  WATER_FACTOR,
  combustionFactors,
  simulate,
  type Factor,
  type Scenario,
} from "./index.js";
import { sampler } from "./model.js";

const point = (scenario: Scenario, key: string): number =>
  simulate(scenario, 200).sources.find((s) => s.key === key)?.co2e.point ?? Number.NaN;

const ALL_FACTORS: Factor[] = [
  GWP.CH4,
  GWP.N2O,
  FUEL_DATA,
  RICE_BASELINE,
  MANGROVE_CARBON,
  MANGROVE_SOIL,
  ...(["natural-gas", "diesel", "furnace-oil", "coal"] as const).flatMap((f) =>
    Object.values(combustionFactors(f)),
  ),
  ...Object.values(KILN_COAL),
  ...Object.values(WATER_FACTOR),
  ...Object.values(PRE_SEASON_FACTOR),
  ...Object.values(AMENDMENT_FACTOR),
  ...Object.values(MANGROVE_GROWTH),
  ...Object.values(MANGROVE_ROOT_RATIO),
];

describe("emission factors", () => {
  it("each cites a known source and sits inside its own range", () => {
    for (const f of ALL_FACTORS) {
      expect(SOURCES[f.source], f.label).toBeDefined();
      expect(f.where.length, f.label).toBeGreaterThan(0);
      if (f.spread.kind !== "none") {
        expect(f.spread.lower, f.label).toBeLessThanOrEqual(f.value);
        expect(f.spread.upper, f.label).toBeGreaterThanOrEqual(f.value);
      }
    }
  });

  it("samples a 95% interval so about 5% of draws fall outside it", () => {
    const draw = sampler(new Rng(1));
    const n = 20_000;
    const { spread } = RICE_BASELINE;
    if (spread.kind !== "ci95") throw new Error("expected an interval");
    let outside = 0;
    for (let i = 0; i < n; i++) {
      const v = draw(RICE_BASELINE);
      if (v < spread.lower || v > spread.upper) outside++;
    }
    expect(outside / n).toBeGreaterThan(0.04);
    expect(outside / n).toBeLessThan(0.06);
  });
});

describe("emission simulator", () => {
  it("works out each source by hand at the published values", () => {
    // Zig-zag: 40 lots of 100,000 bricks x 21 t coal x 25.8 GJ/t = 21.672 TJ.
    const tj = 21.672;
    const kiln = tj * 94.6 + ((tj * 10) / 1000) * 28 + ((tj * 1.5) / 1000) * 265;
    expect(point(EXAMPLE, "kiln")).toBeCloseTo(kiln, 6);
    // 0.85 kg CH4/ha/day x 112 days x 1 ha, as t CO2e.
    expect(point(EXAMPLE, "paddy")).toBeCloseTo((0.85 * 112 * 28) / 1000, 9);
    // 10 TJ of natural gas.
    expect(point(EXAMPLE, "boiler")).toBeCloseTo(561 + 0.01 * 28 + 0.001 * 265, 9);
    // 10 ha tropical wet, planted: growth with roots as carbon, plus soil, as CO2.
    const carbon = 10 * 9.9 * 1.49 * 0.451 + 10 * 1.62;
    expect(point(EXAMPLE, "mangrove")).toBeCloseTo((carbon * 44) / 12, 9);
  });

  it("agrees with the World Bank's own figure for a fixed chimney kiln", () => {
    // Table 5.5 of the 2011 report: 2,134 t CO2 a season from 4 million bricks at 22 t coal.
    const fck: Scenario = { ...EXAMPLE, kiln: { type: "fck", bricks: 4_000_000 } };
    const co2 = simulate(fck, 100).sources.find((s) => s.key === "kiln")?.gases.CO2 ?? 0;
    const at22 = (co2 * 22) / 24;
    expect(Math.abs(at22 - 2134) / 2134).toBeLessThan(0.02);
  });

  it("applies the organic amendment scaling of Equation 5.3", () => {
    const straw: Scenario = {
      ...EXAMPLE,
      paddy: { ...EXAMPLE.paddy, amendments: [{ kind: "straw-short", tonnesPerHa: 5 }] },
    };
    expect(point(straw, "paddy") / point(EXAMPLE, "paddy")).toBeCloseTo(6 ** 0.59, 9);
  });

  it("cuts paddy methane by the drainage factor under alternate wetting and drying", () => {
    const awd: Scenario = { ...EXAMPLE, paddy: { ...EXAMPLE.paddy, water: "multiple-drainage" } };
    expect(point(awd, "paddy") / point(EXAMPLE, "paddy")).toBeCloseTo(0.55, 9);
  });

  it("gives intervals around the point and nets emissions against removals", () => {
    const r = simulate(EXAMPLE, 2000);
    for (const s of r.sources) {
      expect(s.co2e.low).toBeLessThan(s.co2e.point);
      expect(s.co2e.high).toBeGreaterThan(s.co2e.point);
    }
    expect(r.net.point).toBeCloseTo(r.emissions.point - r.removals.point, 9);
    expect(r.net.low).toBeLessThan(r.net.high);
  });

  it("gives the same answer for the same seed", () => {
    expect(simulate(EXAMPLE, 500, 7)).toEqual(simulate(EXAMPLE, 500, 7));
  });

  it("refuses negative or missing amounts", () => {
    expect(() => simulate({ ...EXAMPLE, kiln: { type: "fck", bricks: -1 } })).toThrow(RangeError);
    expect(() =>
      simulate({ ...EXAMPLE, boiler: { fuel: "diesel", gigajoules: Number.NaN } }),
    ).toThrow(RangeError);
    expect(() => simulate({ ...EXAMPLE, paddy: { ...EXAMPLE.paddy, days: 400 } })).toThrow(
      RangeError,
    );
  });
});
