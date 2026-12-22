import type { Domain } from "./factors.js";
import { EXAMPLE } from "./example.js";
import { simulate, type Interval } from "./model.js";

/** How many hectares of mangrove it takes to take up a yearly emission. */
export interface HectaresNeeded {
  /** With every factor at its published value. */
  readonly point: number;
  /** Fewest hectares: the emission at its low end against the highest uptake per hectare. */
  readonly least: number;
  /** Most hectares: the emission at its high end against the lowest uptake per hectare. */
  readonly most: number;
  /** Uptake of one hectare, t CO2e a year, from the same simulation as the main result. */
  readonly perHectare: Interval;
}

/**
 * Turns a yearly emission into the mangrove area that would balance it, using the cited
 * growth, root, carbon and soil factors of the simulator. Uptake of one hectare is simulated
 * with the kiln, paddy and boiler switched off. The figure is a yearly balance on paper: it does
 * not say that the area exists, is planted or is credited.
 */
export function hectaresToBalance(
  emissions: Interval,
  domain: Domain,
  planted: boolean,
): HectaresNeeded {
  const one = simulate({
    ...EXAMPLE,
    kiln: { type: EXAMPLE.kiln.type, bricks: 0 },
    paddy: { ...EXAMPLE.paddy, hectares: 0 },
    boiler: { ...EXAMPLE.boiler, gigajoules: 0 },
    mangrove: { hectares: 1, domain, planted },
  }).removals;
  return {
    point: emissions.point / one.point,
    least: emissions.low / one.high,
    most: emissions.high / one.low,
    perHectare: one,
  };
}
