/**
 * How plantation carbon changes with stand age, from the chronosequence regressions of Uddin,
 * Abdul Aziz and Lovelock (2023), Supporting Tables S2 and S3: plots of different ages surveyed
 * once in 2020, not the same plot measured over time. Pure, so the page and tests share it.
 */

export type Region = "East" | "Central" | "West";

export const GROWTH_PAPER = {
  citation:
    "Uddin, Abdul Aziz and Lovelock (2023), Global Change Biology 29: 3331-3346, Supporting Tables S2 and S3",
  url: "https://doi.org/10.1111/gcb.16674",
} as const;

/** Stand ages the regressions were fitted on, in years. Nothing is drawn outside them. */
export const AGE_RANGE: readonly [number, number] = [5, 42];

/** Biomass carbon of trees and saplings, Mg C ha-1 = a exp(b age) (Table S2). */
export const BIOMASS_CURVE: Readonly<
  Record<Region, { a: number; b: number; r2: number; p: string }>
> = {
  East: { a: 26.32, b: 0.0233, r2: 0.42, p: "0.00014" },
  Central: { a: 22.23, b: 0.0319, r2: 0.79, p: "0.000029" },
  West: { a: 11.47, b: 0.0589, r2: 0.79, p: "0.00015" },
};

/** Soil organic carbon to 1 m, Mg C ha-1 = a + b age (Table S3). The age effect is not significant. */
export const SOIL_LINE: Readonly<Record<Region, { a: number; b: number; r2: number; p: string }>> =
  {
    East: { a: 102.4, b: 0.9991, r2: 0.04, p: "0.47" },
    Central: { a: 71.5, b: 1.1086, r2: 0.16, p: "0.13" },
    West: { a: 115.5, b: 1.682, r2: 0.14, p: "0.24" },
  };

/** The coast a plantation subplot lies on, from the first letter of its id; null for the reference. */
export function regionOf(plotId: string): Region | null {
  const first = plotId.trim().charAt(0).toUpperCase();
  if (first === "E") return "East";
  if (first === "C") return "Central";
  if (first === "W") return "West";
  return null;
}

export function biomassAt(region: Region, age: number): number {
  const { a, b } = BIOMASS_CURVE[region];
  return a * Math.exp(b * age);
}

export function soilAt(region: Region, age: number): number {
  const { a, b } = SOIL_LINE[region];
  return a + b * age;
}

/** Standard normal quantile for a two-sided 90% band. */
const Z90 = 1.6449;

/**
 * Spread of surveyed plots around the biomass curve, as the standard deviation of the log
 * ratio of observed to curve. Two degrees of freedom are taken for the two fitted constants.
 */
export function logSpread(
  region: Region,
  points: readonly { age: number; value: number }[],
): number {
  const usable = points.filter((p) => p.value > 0);
  if (usable.length < 3) return Number.NaN;
  const sum = usable.reduce((s, p) => s + Math.log(p.value / biomassAt(region, p.age)) ** 2, 0);
  return Math.sqrt(sum / (usable.length - 2));
}

/** Where 90% of plots of the region would lie at an age, if the surveyed scatter held at every age. */
export function band(region: Region, age: number, spread: number): readonly [number, number] {
  const mid = biomassAt(region, age);
  const f = Math.exp(Z90 * spread);
  return [mid / f, mid * f];
}
