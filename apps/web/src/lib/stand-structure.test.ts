import { describe, expect, it } from "vitest";
import { standSummary, structureBins } from "./stand-structure";
import { saplingsOf, treesOf } from "./trees";

const stem = (dbh: number, height: number) => ({ species: "Sonneratia apetala", dbh, height });

describe("stand structure", () => {
  it("scales each class to a hectare from its own circle", () => {
    const s = standSummary([stem(20, 10), stem(40, 20)], [stem(2, 2)]);
    expect(s.trees.stems).toBe(2);
    expect(s.trees.perHa).toBeCloseTo(2 * (10_000 / (Math.PI * 100)), 9);
    expect(s.saplings.perHa).toBeCloseTo(10_000 / (Math.PI * 9), 9);
    expect(s.trees.meanDbh).toBe(30);
    expect(s.trees.meanHeight).toBe(15);
    expect(s.trees.tallest).toBe(20);
    // pi/4 (0.2^2 + 0.4^2) m2 in 314.16 m2.
    expect(s.trees.basalArea).toBeCloseTo(((Math.PI / 4) * 0.2 * 10_000) / (Math.PI * 100), 9);
  });

  it("gives empty means for a class with no stems", () => {
    const s = standSummary([], []);
    expect(s.saplings.meanDbh).toBeNull();
    expect(s.saplings.basalArea).toBe(0);
  });

  it("bins every stem once, in edges that start at 0", () => {
    const trees = treesOf("WT5P1SP1");
    const saplings = saplingsOf("WT5P1SP1");
    for (const [field, width] of [
      ["dbh", 2],
      ["height", 1],
    ] as const) {
      const bins = structureBins(trees, saplings, field, width);
      expect(bins[0]?.from).toBe(0);
      expect(bins.reduce((s, b) => s + b.trees, 0)).toBe(trees.length);
      expect(bins.reduce((s, b) => s + b.saplings, 0)).toBe(saplings.length);
    }
    expect(structureBins([], [], "dbh", 2)).toEqual([]);
  });

  it("puts a value on an edge in the bin above it", () => {
    const bins = structureBins([stem(10, 5)], [], "dbh", 5);
    expect(bins.map((b) => b.trees)).toEqual([0, 0, 1]);
  });
});
