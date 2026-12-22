import { describe, expect, it } from "vitest";
import { buildContext, detectBatch, detectRecord } from "./detectors.js";
import { syntheticRecords } from "./fixtures.js";
import { Rng } from "./prng.js";

const records = syntheticRecords();
const ctx = buildContext(records);
const target = records[5];
if (target === undefined) throw new Error("fixture is empty");
const others = records.filter((r) => r.id !== target.id);

describe("detectRecord", () => {
  it("passes a genuine record", () => {
    expect(detectRecord(target, ctx, others)).toEqual({ verdict: "pass", layers: [] });
  });

  it.each([
    ["negative value", { observed: -1 }],
    ["not a number", { observed: Number.NaN }],
    ["impossible age", { age: 300 }],
    ["outside Bangladesh", { lat: 51 }],
    ["unknown position", { position: "Offshore" }],
  ])("rejects %s at the schema layer", (_name, change) => {
    expect(detectRecord({ ...target, ...change }, ctx, others)).toEqual({
      verdict: "reject",
      layers: ["schema"],
    });
  });

  it("sends a copy of an existing plot to review as a duplicate", () => {
    const copy = { ...target, id: "NEW", observed: target.observed * 1.01 };
    const result = detectRecord(copy, ctx, records);
    expect(result.verdict).toBe("review");
    expect(result.layers).toContain("duplicate");
  });

  it("rejects a survey date outside the site's window", () => {
    const result = detectRecord({ ...target, surveyedAt: "2019-01-01" }, ctx, others);
    expect(result).toEqual({ verdict: "reject", layers: ["window"] });
  });

  it("flags a value far from the model's prediction for review", () => {
    const result = detectRecord({ ...target, observed: target.observed * 30 }, ctx, others);
    expect(result.verdict).toBe("review");
    expect(result.layers).toContain("model");
  });

  it("flags a plot far from every plot at its site", () => {
    const result = detectRecord({ ...target, lat: target.lat + 0.2 }, ctx, others);
    expect(result.layers).toContain("spatial");
  });
});

describe("detectBatch", () => {
  it("passes an empty batch", () => {
    expect(detectBatch([], ctx, new Rng(1)).verdict).toBe("pass");
  });
});
