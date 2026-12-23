import { UNITS } from "@carbon-iq/assistant";
import { beforeEach, describe, expect, it } from "vitest";
import { cosine, rankPassages, resetSemanticCache, semanticUnits, type Embed } from "./semantic";

/** A toy embedding: one axis per unit, so the nearest passage is known in advance. */
const toy =
  (target: number): Embed =>
  (texts, task) =>
    Promise.resolve(
      texts.map((_, i) =>
        UNITS.map((_u, axis) =>
          task === "query" ? (axis === target ? 1 : 0) : axis === i ? 1 : 0,
        ),
      ),
    );

describe("semantic passages", () => {
  beforeEach(() => {
    resetSemanticCache();
  });

  it("measures cosine", () => {
    expect(cosine([1, 0], [1, 0])).toBeCloseTo(1);
    expect(cosine([1, 0], [0, 1])).toBeCloseTo(0);
    expect(cosine([0, 0], [1, 1])).toBe(0);
  });

  it("returns the passage whose vector is nearest", async () => {
    const out = await semanticUnits("anything", 3, toy(4), true);
    expect(out.map((u) => u.id)).toEqual([UNITS[4]?.id]);
  });

  it("returns nothing when the service is off or fails", async () => {
    expect(await semanticUnits("x", 3, toy(1), false)).toEqual([]);
    expect(await semanticUnits("x", 3, () => Promise.resolve(null), true)).toEqual([]);
  });

  it("ranks every passage, highest first, for the admin check", async () => {
    const ranked = await rankPassages("anything", toy(2), true);
    expect(ranked?.length).toBe(UNITS.length);
    expect(ranked?.[0]?.unit.id).toBe(UNITS[2]?.id);
    expect(ranked?.[0]?.score).toBeCloseTo(1);
    expect(await rankPassages("x", toy(1), false)).toBeNull();
  });
});
