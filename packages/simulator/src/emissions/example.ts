import { KILN_BRICKS, RICE_DAYS } from "./factors.js";
import type { Scenario } from "./model.js";

/**
 * The inputs the simulator opens with. They describe no real kiln, farm, factory or forest:
 * they are starting points to change. Two come from sources: bricks fired by a typical zig-zag
 * kiln in a year, and the default South Asian rice season.
 */
export const EXAMPLE: Scenario = {
  kiln: { type: "zigzag", bricks: KILN_BRICKS.zigzag },
  paddy: {
    hectares: 1,
    days: RICE_DAYS.value,
    water: "continuous",
    preSeason: "dry-short",
    amendments: [],
  },
  boiler: { fuel: "natural-gas", gigajoules: 10_000 },
  mangrove: { hectares: 10, domain: "tropical-wet", planted: true },
};
