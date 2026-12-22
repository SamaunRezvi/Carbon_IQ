import { describe, expect, it } from "vitest";
import { reviewQueue } from "./review-queue";

describe("review queue", () => {
  it("flags only a small share of the registered records", () => {
    const { total, entries } = reviewQueue();
    expect(total).toBeGreaterThan(100);
    expect(entries.length).toBeLessThan(total * 0.1);
  });

  it("gives every entry a reason layer and lists the most flagged first", () => {
    const { entries } = reviewQueue();
    for (const e of entries) expect(e.layers.length).toBeGreaterThan(0);
    for (let i = 1; i < entries.length; i++)
      expect(entries[i - 1]?.layers.length ?? 0).toBeGreaterThanOrEqual(
        entries[i]?.layers.length ?? 0,
      );
  });
});
