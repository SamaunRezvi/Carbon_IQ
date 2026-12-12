import { Rng } from "../prng.js";
import {
  AMENDMENT_EXPONENT,
  AMENDMENT_FACTOR,
  CO2_PER_C,
  FUEL_DATA,
  GWP,
  KILN_COAL,
  MANGROVE_CARBON,
  MANGROVE_GROWTH,
  MANGROVE_ROOT_RATIO,
  MANGROVE_SOIL,
  PRE_SEASON_FACTOR,
  RICE_BASELINE,
  WATER_FACTOR,
  combustionFactors,
  type Amendment,
  type Domain,
  type Factor,
  type Fuel,
  type Kiln,
  type PreSeason,
  type WaterRegime,
} from "./factors.js";

export interface Scenario {
  readonly kiln: { readonly type: Kiln; readonly bricks: number };
  readonly paddy: {
    readonly hectares: number;
    readonly days: number;
    readonly water: WaterRegime;
    readonly preSeason: PreSeason;
    readonly amendments: readonly { readonly kind: Amendment; readonly tonnesPerHa: number }[];
  };
  /** Fuel burned in a year, GJ on a net calorific basis. */
  readonly boiler: { readonly fuel: Fuel; readonly gigajoules: number };
  readonly mangrove: {
    readonly hectares: number;
    readonly domain: Domain;
    /** Planted or regrowing on cleared land, so its soil is still gaining carbon. */
    readonly planted: boolean;
  };
}

export type SourceKey = "kiln" | "paddy" | "boiler" | "mangrove";

export interface Interval {
  /** With every factor at its published value. */
  readonly point: number;
  /** 2.5th and 97.5th percentiles of the simulation. */
  readonly low: number;
  readonly high: number;
}

/** One factor as used in a result: its published value and how it was sampled. */
export interface UsedFactor {
  readonly key: string;
  readonly factor: Factor;
}

export interface SourceResult {
  readonly key: SourceKey;
  readonly kind: "emission" | "removal";
  /** t CO2e per year, always positive: an emission adds, a removal takes away. */
  readonly co2e: Interval;
  /** Mass of each gas at the published values, tonnes per year. */
  readonly gases: { readonly CO2: number; readonly CH4: number; readonly N2O: number };
  readonly factors: readonly UsedFactor[];
}

export interface Result {
  readonly sources: readonly SourceResult[];
  readonly emissions: Interval;
  readonly removals: Interval;
  /** Emissions minus removals, t CO2e per year. */
  readonly net: Interval;
  readonly draws: number;
  readonly seed: number;
}

/** The IPCC ran 5,000 iterations for its own ranges (2006 Guidelines, Vol. 2, section 1.5.3). */
export const DRAWS = 5000;
export const SEED = 2026;

const Z95 = 1.959963984540054;

/** Draws a factor: one value per call, or the published value when sampling is off. */
type Draw = (factor: Factor) => number;

const published: Draw = (f) => f.value;

/** Exported for tests: draws factors the same way the simulation does. */
export function sampler(rng: Rng): Draw {
  const normal = (): number => {
    // Box-Muller; 1 - next() keeps the log away from zero.
    const u = 1 - rng.next();
    const v = rng.next();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  };
  return (f) => {
    const s = f.spread;
    if (s.kind === "none") return f.value;
    if (s.kind === "sources") return rng.between(s.lower, s.upper);
    const mu = (Math.log(s.lower) + Math.log(s.upper)) / 2;
    const sigma = (Math.log(s.upper) - Math.log(s.lower)) / (2 * Z95);
    return Math.exp(mu + sigma * normal());
  };
}

interface Gases {
  readonly CO2: number;
  readonly CH4: number;
  readonly N2O: number;
}

const co2e = (g: Gases): number => g.CO2 + g.CH4 * GWP.CH4.value + g.N2O * GWP.N2O.value;

/** Coal burned in the kiln, then the same combustion factors as any coal fire. */
function kiln(s: Scenario["kiln"], draw: Draw): Gases {
  const coal = combustionFactors("coal");
  const tonnes = (s.bricks / 100_000) * draw(KILN_COAL[s.type]);
  const tj = (tonnes * draw(coal.ncv)) / 1000;
  return {
    CO2: (tj * draw(coal.co2)) / 1000,
    CH4: (tj * draw(coal.ch4)) / 1000,
    N2O: (tj * draw(coal.n2o)) / 1000,
  };
}

/** Tier 1: baseline times the scaling factors, times days and area (Equations 5.1 to 5.3). */
function paddy(s: Scenario["paddy"], draw: Draw): Gases {
  const organic = s.amendments.reduce(
    (sum, a) => sum + a.tonnesPerHa * draw(AMENDMENT_FACTOR[a.kind]),
    0,
  );
  const perDay =
    draw(RICE_BASELINE) *
    draw(WATER_FACTOR[s.water]) *
    draw(PRE_SEASON_FACTOR[s.preSeason]) *
    (1 + organic) ** AMENDMENT_EXPONENT;
  return { CO2: 0, CH4: (perDay * s.days * s.hectares) / 1000, N2O: 0 };
}

function boiler(s: Scenario["boiler"], draw: Draw): Gases {
  const f = combustionFactors(s.fuel);
  const tj = (s.gigajoules * draw(FUEL_DATA)) / 1000;
  return {
    CO2: (tj * draw(f.co2)) / 1000,
    CH4: (tj * draw(f.ch4)) / 1000,
    N2O: (tj * draw(f.n2o)) / 1000,
  };
}

/**
 * Gains only: growth with its roots, as carbon, plus soil carbon where the stand is planted.
 * No harvest, die-back or disturbance is taken away. Returned as CO2 taken up.
 */
function mangrove(s: Scenario["mangrove"], draw: Draw): Gases {
  const biomass =
    s.hectares *
    draw(MANGROVE_GROWTH[s.domain]) *
    (1 + draw(MANGROVE_ROOT_RATIO[s.domain])) *
    draw(MANGROVE_CARBON);
  const soil = s.planted ? s.hectares * draw(MANGROVE_SOIL) : 0;
  return { CO2: (biomass + soil) * CO2_PER_C, CH4: 0, N2O: 0 };
}

function factorsOf(key: SourceKey, s: Scenario): UsedFactor[] {
  const used = (entries: [string, Factor][]): UsedFactor[] =>
    entries.map(([k, factor]) => ({ key: k, factor }));
  if (key === "kiln") {
    const c = combustionFactors("coal");
    return used([
      ["coal-per-bricks", KILN_COAL[s.kiln.type]],
      ["ncv", c.ncv],
      ["co2", c.co2],
      ["ch4", c.ch4],
      ["n2o", c.n2o],
      ["gwp-ch4", GWP.CH4],
      ["gwp-n2o", GWP.N2O],
    ]);
  }
  if (key === "paddy") {
    return used([
      ["baseline", RICE_BASELINE],
      ["water", WATER_FACTOR[s.paddy.water]],
      ["pre-season", PRE_SEASON_FACTOR[s.paddy.preSeason]],
      ...s.paddy.amendments.map((a): [string, Factor] => [
        `amendment-${a.kind}`,
        AMENDMENT_FACTOR[a.kind],
      ]),
      ["gwp-ch4", GWP.CH4],
    ]);
  }
  if (key === "boiler") {
    const f = combustionFactors(s.boiler.fuel);
    return used([
      ["fuel-data", FUEL_DATA],
      ["co2", f.co2],
      ["ch4", f.ch4],
      ["n2o", f.n2o],
      ["gwp-ch4", GWP.CH4],
      ["gwp-n2o", GWP.N2O],
    ]);
  }
  return used([
    ["growth", MANGROVE_GROWTH[s.mangrove.domain]],
    ["root-ratio", MANGROVE_ROOT_RATIO[s.mangrove.domain]],
    ["carbon", MANGROVE_CARBON],
    ...(s.mangrove.planted ? [["soil", MANGROVE_SOIL] as [string, Factor]] : []),
  ]);
}

const KEYS: readonly SourceKey[] = ["kiln", "paddy", "boiler", "mangrove"];

function gasesOf(key: SourceKey, s: Scenario, draw: Draw): Gases {
  if (key === "kiln") return kiln(s.kiln, draw);
  if (key === "paddy") return paddy(s.paddy, draw);
  if (key === "boiler") return boiler(s.boiler, draw);
  return mangrove(s.mangrove, draw);
}

function check(s: Scenario): void {
  const amounts = [
    s.kiln.bricks,
    s.paddy.hectares,
    s.paddy.days,
    s.boiler.gigajoules,
    s.mangrove.hectares,
    ...s.paddy.amendments.map((a) => a.tonnesPerHa),
  ];
  if (amounts.some((n) => !Number.isFinite(n) || n < 0))
    throw new RangeError("Every amount must be a number of zero or more.");
  if (s.paddy.days > 366) throw new RangeError("A growing season cannot be longer than a year.");
}

function percentile(sorted: readonly number[], p: number): number {
  const at = (sorted.length - 1) * p;
  const lo = Math.floor(at);
  const hi = Math.ceil(at);
  const a = sorted[lo] ?? 0;
  const b = sorted[hi] ?? a;
  return a + (b - a) * (at - lo);
}

function interval(point: number, samples: number[]): Interval {
  samples.sort((x, y) => x - y);
  return { point, low: percentile(samples, 0.025), high: percentile(samples, 0.975) };
}

/**
 * Emissions and removals for a scenario, each with a 95% interval from sampling every factor
 * independently. Activity amounts are taken as given, except recorded fuel use, which carries
 * the IPCC default of plus or minus 5%.
 */
export function simulate(scenario: Scenario, draws = DRAWS, seed = SEED): Result {
  check(scenario);
  const draw = sampler(new Rng(seed));
  const runs = KEYS.map(() => [] as number[]);
  const emitted: number[] = [];
  const removed: number[] = [];
  const net: number[] = [];
  for (let i = 0; i < draws; i++) {
    let e = 0;
    let r = 0;
    KEYS.forEach((key, k) => {
      const value = co2e(gasesOf(key, scenario, draw));
      runs[k]?.push(value);
      if (key === "mangrove") r += value;
      else e += value;
    });
    emitted.push(e);
    removed.push(r);
    net.push(e - r);
  }
  const sources = KEYS.map((key, k): SourceResult => {
    const gases = gasesOf(key, scenario, published);
    return {
      key,
      kind: key === "mangrove" ? "removal" : "emission",
      co2e: interval(co2e(gases), runs[k] ?? []),
      gases,
      factors: factorsOf(key, scenario),
    };
  });
  const pointOf = (kind: SourceResult["kind"]): number =>
    sources.filter((s) => s.kind === kind).reduce((n, s) => n + s.co2e.point, 0);
  const e = pointOf("emission");
  const r = pointOf("removal");
  return {
    sources,
    emissions: interval(e, emitted),
    removals: interval(r, removed),
    net: interval(e - r, net),
    draws,
    seed,
  };
}
