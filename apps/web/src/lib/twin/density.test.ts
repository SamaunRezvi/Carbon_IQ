import { describe, expect, it } from "vitest";
import { spacingFor, TREE_COUNTS, TREE_DENSITY } from "./density";

describe("tree density", () => {
  it("draws at least half as many trees again as each look's spacing gives", () => {
    expect(TREE_DENSITY).toBeGreaterThanOrEqual(1.5);
    // Stems per square metre go as one over the spacing squared.
    expect((6 / spacingFor(6)) ** 2).toBeCloseTo(TREE_DENSITY, 6);
  });

  it("lets every layer draw more on desktops than on phones", () => {
    for (const layer of Object.values(TREE_COUNTS)) {
      expect(layer.full).toBeGreaterThan(layer.light);
      expect(layer.light).toBeGreaterThan(0);
    }
  });
});
