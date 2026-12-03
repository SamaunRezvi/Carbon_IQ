import { describe, expect, it } from "vitest";
import { boxStats, histogram, median, quantile } from "./stats";

describe("quantile and median", () => {
  it("interpolates between values", () => {
    expect(quantile([1, 2, 3, 4], 0.5)).toBe(2.5);
    expect(median([3, 1, 2])).toBe(2);
  });
  it("is not a number for no values", () => {
    expect(quantile([], 0.5)).toBeNaN();
  });
});

describe("boxStats", () => {
  it("separates an outlier from the whiskers", () => {
    const stats = boxStats([1, 2, 3, 4, 5, 6, 7, 8, 9, 100]);
    expect(stats.median).toBe(5.5);
    expect(stats.outliers).toEqual([100]);
    expect(stats.whiskers).toEqual([1, 9]);
  });
});

describe("histogram", () => {
  it("counts every value once and puts the maximum in the last bin", () => {
    const h = histogram([0, 1, 2, 3, 4, 10], 5);
    expect(h.counts.reduce((a, b) => a + b, 0)).toBe(6);
    expect(h.counts[4]).toBe(1);
    expect(h.edges).toHaveLength(6);
  });
  it("returns nothing for no values", () => {
    expect(histogram([], 5)).toEqual({ edges: [], counts: [] });
  });
});
