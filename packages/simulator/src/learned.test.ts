import { describe, expect, it } from "vitest";
import { featuresOf, looksOdd, score, train, trainPerSite } from "./learned.js";
import { syntheticRecords } from "./fixtures.js";
import { Rng } from "./prng.js";

const records = syntheticRecords(4, 14);

describe("learned detector", () => {
  it("needs enough peers at the site to describe a record", () => {
    const [first] = records;
    if (first === undefined) throw new Error("no records");
    expect(featuresOf(first, [first])).toBeNull();
    expect(featuresOf(first, records)).toHaveLength(3);
  });

  it("gives an obvious outlier a higher score than a typical row", () => {
    const rng = new Rng(3);
    const rows = Array.from({ length: 200 }, () => [rng.between(-1, 1), rng.between(-1, 1)]);
    const forest = train(rows, 11);
    if (forest === null) throw new Error("no forest");
    expect(score(forest, [9, 9])).toBeGreaterThan(score(forest, [0, 0]));
    expect(score(forest, [9, 9])).toBeGreaterThan(forest.threshold);
  });

  it("refuses to train on too few rows", () => {
    expect(train([[0, 0]], 1)).toBeNull();
  });

  it("is deterministic for a seed and trains one forest per site", () => {
    const a = trainPerSite(records);
    const b = trainPerSite(records);
    expect([...a.keys()]).toEqual([...b.keys()]);
    expect([...a.values()].map((f) => f.threshold)).toEqual(
      [...b.values()].map((f) => f.threshold),
    );
  });

  it("does not flag a record when no forest exists for its site", () => {
    const [first] = records;
    if (first === undefined) throw new Error("no records");
    expect(looksOdd(undefined, first, records)).toBe(false);
  });
});
