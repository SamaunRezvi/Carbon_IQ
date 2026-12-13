import { describe, expect, it } from "vitest";
import { BELOW_GROUND_EXAGGERATION } from "../cross-section";
import { soilOf } from "../soil";
import { BLOCK_WALL_DEPTH, UNSAMPLED, blockHalfWidth, strataOf, wallBands } from "./ground-block";

describe("ground block", () => {
  it("draws the walls as deep as the cross-section draws the soil", () => {
    expect(BLOCK_WALL_DEPTH).toBe(BELOW_GROUND_EXAGGERATION);
  });

  it("leaves room round the plot rope", () => {
    expect(blockHalfWidth(14)).toBe(20);
    expect(blockHalfWidth(4)).toBe(16);
  });

  it("shades kept layers and leaves the rest plain", () => {
    const strata = strataOf(soilOf("NT1P1SP1"));
    expect(strata).toHaveLength(5);
    // NT1P1SP1 keeps the top three layers only.
    expect(strata.map((s) => s.colour !== null)).toEqual([true, true, true, false, false]);
    expect(strataOf(null)).toEqual([]);
  });

  it("covers the whole wall without gaps", () => {
    for (const strata of [strataOf(soilOf("WT5P1SP1")), strataOf(soilOf("NT1P1SP1")), []]) {
      const bands = wallBands(strata);
      expect(bands[0]?.from).toBe(0);
      expect(bands.at(-1)?.to).toBe(1);
      for (let i = 1; i < bands.length; i += 1) expect(bands[i]?.from).toBe(bands[i - 1]?.to);
    }
    expect(wallBands([])).toEqual([{ from: 0, to: 1, colour: UNSAMPLED, kept: false }]);
  });

  it("fills a gap between layers with a plain band", () => {
    const bands = wallBands([
      { top: 0, bottom: 10, colour: "rgb(1,2,3)" },
      { top: 30, bottom: 50, colour: "rgb(4,5,6)" },
    ]);
    expect(bands.map((b) => [b.from, b.to, b.kept])).toEqual([
      [0, 0.1, true],
      [0.1, 0.3, false],
      [0.3, 0.5, true],
      [0.5, 1, false],
    ]);
  });
});
