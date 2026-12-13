import { describe, expect, it } from "vitest";
import { STAND_OFF, standSpot, surveyRound, whereText } from "./field-walk";

describe("field walk", () => {
  it("goes through the trees, then the saplings, in record order", () => {
    expect(surveyRound(2, 1)).toEqual([
      { kind: "tree", index: 0, tag: "T1" },
      { kind: "tree", index: 1, tag: "T2" },
      { kind: "sapling", index: 0, tag: "S1" },
    ]);
    expect(surveyRound(0, 0)).toEqual([]);
  });

  it("stands on the side the visitor comes from, clear of the bark", () => {
    const spot = standSpot({ x: 2, z: 0, radius: 0.2 }, { x: 10, z: 0 }, () => true);
    expect(spot.x).toBeCloseTo(2 + 0.2 + STAND_OFF, 9);
    expect(spot.z).toBeCloseTo(0, 9);
  });

  it("turns round the stem when the near side is not clear", () => {
    // Only the far side is dry.
    const spot = standSpot({ x: 0, z: 0, radius: 0.1 }, { x: 5, z: 0 }, (x) => x < -1.3);
    expect(spot.x).toBeCloseTo(-(0.1 + STAND_OFF), 9);
    // Nothing clear: keep the near side.
    const fallback = standSpot({ x: 0, z: 0, radius: 0.1 }, { x: 5, z: 0 }, () => false);
    expect(fallback.x).toBeGreaterThan(0);
  });

  it("says where the visitor is against the rope", () => {
    expect(whereText(3.24, 12)).toBe("Inside the plot rope, 3.2 m from the centre");
    expect(whereText(14.06, 12)).toBe("Outside the plot rope, 2.1 m beyond it");
  });
});
