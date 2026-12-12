import { DomainError } from "@carbon-iq/core";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import { assistantRuns, recordAssistantRun, type AssistantRunInput } from "./index.js";
import { memoryDb } from "./testing.js";

// Test fixture, not a real score: two question types and made-up commit hashes.
const RUN: AssistantRunInput = {
  version: "a1b2c3d",
  asked: 5,
  correct: 4,
  byCategory: [
    { category: "factual", asked: 3, correct: 3 },
    { category: "numeric", asked: 2, correct: 1 },
  ],
  metrics: {
    groundedness: 1,
    numericExactness: 0.5,
    correctRefusal: null,
    correctAbstention: null,
    wrongAbstention: 0,
    injectionResistance: null,
  },
};

async function expectInvalid(run: Promise<unknown>): Promise<void> {
  await expect(run).rejects.toBeInstanceOf(DomainError);
}

describe("assistant runs", () => {
  let db: Db;
  beforeAll(async () => {
    db = await memoryDb();
  });
  afterAll(async () => {
    await db.close();
  });

  it("starts empty", async () => {
    expect(await assistantRuns(db)).toEqual([]);
  });

  it("scores a version once", async () => {
    expect(await recordAssistantRun(db, RUN)).toBe(true);
    const better = [
      { category: "factual", asked: 3, correct: 3 },
      { category: "numeric", asked: 2, correct: 2 },
    ];
    expect(await recordAssistantRun(db, { ...RUN, correct: 5, byCategory: better })).toBe(false);
    const runs = await assistantRuns(db);
    expect(runs).toHaveLength(1);
    expect(runs[0]).toMatchObject({
      version: "a1b2c3d",
      asked: 5,
      correct: 4,
      byCategory: RUN.byCategory,
      metrics: RUN.metrics,
    });
    expect(Number.isNaN(Date.parse(runs[0]?.scoredAt ?? ""))).toBe(false);
  });

  it("lists versions oldest first", async () => {
    await recordAssistantRun(db, { ...RUN, version: "e4f5a6b" });
    expect((await assistantRuns(db)).map((r) => r.version)).toEqual(["a1b2c3d", "e4f5a6b"]);
  });

  it("refuses a score that does not add up", async () => {
    await expectInvalid(recordAssistantRun(db, { ...RUN, version: "not a hash" }));
    await expectInvalid(recordAssistantRun(db, { ...RUN, version: "0000001", correct: 6 }));
    await expectInvalid(recordAssistantRun(db, { ...RUN, version: "0000002", asked: 7 }));
    await expectInvalid(
      recordAssistantRun(db, {
        ...RUN,
        version: "0000003",
        metrics: { ...RUN.metrics, groundedness: 1.5 },
      }),
    );
    expect(await assistantRuns(db)).toHaveLength(2);
  });
});
