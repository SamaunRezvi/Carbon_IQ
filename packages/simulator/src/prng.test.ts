import { describe, expect, it } from "vitest";
import { moveKm, distanceKm } from "./geo.js";
import { Rng } from "./prng.js";

describe("Rng", () => {
  it("repeats for the same seed and differs for another", () => {
    const a = new Rng(5);
    const b = new Rng(5);
    const c = new Rng(6);
    const first = [a.next(), a.next(), a.next()];
    expect([b.next(), b.next(), b.next()]).toEqual(first);
    expect([c.next(), c.next(), c.next()]).not.toEqual(first);
  });
  it("samples distinct items", () => {
    const picked = new Rng(1).sample([1, 2, 3, 4, 5, 6], 4);
    expect(new Set(picked).size).toBe(4);
  });
  it("stays inside its range", () => {
    const rng = new Rng(2);
    for (let i = 0; i < 200; i++) {
      const v = rng.between(3, 4);
      expect(v).toBeGreaterThanOrEqual(3);
      expect(v).toBeLessThan(4);
    }
  });
});

describe("geo", () => {
  it("moves by about the requested distance", () => {
    const moved = moveKm(22, 90, 10, 1.1);
    expect(distanceKm(22, 90, moved.lat, moved.lon)).toBeCloseTo(10, 1);
  });
});
