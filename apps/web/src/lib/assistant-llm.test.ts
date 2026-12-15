import { describe, expect, it } from "vitest";
import { draftWithModel, strayFigures, type Grounding } from "./assistant-llm";
import { replyWithModel } from "./assistant-reply";

const grounding: Grounding = {
  facts: ["plot:A1 Lower bound (cm2 m): 12,345", "plot:A1 Share withheld: 40.0%"],
  passages: [],
};

describe("the figure check on a model reply", () => {
  it("accepts numbers that came from the lookups, the question or the site guide", () => {
    expect(
      strayFigures("The lower bound is 12,345 and 40.0% is held back.", "plot A1", grounding),
    ).toEqual([]);
    expect(strayFigures("The talk closes after 5 minutes.", "how long", grounding)).toEqual([]);
  });

  it("finds a number nobody gave", () => {
    expect(strayFigures("It is 777 tonnes.", "plot A1", grounding)).toEqual(["777"]);
  });

  it("sends a draft with a stray number back once, then gives up", async () => {
    let calls = 0;
    const bad = (): Promise<string> => {
      calls += 1;
      return Promise.resolve("It holds 999 tonnes.");
    };
    expect(await draftWithModel("plot A1", grounding, bad, "")).toBeNull();
    expect(calls).toBe(2);
    let n = 0;
    const fixes = (): Promise<string> => {
      n += 1;
      return Promise.resolve(n === 1 ? "It holds 999 tonnes." : "The lower bound is 12,345.");
    };
    expect(await draftWithModel("plot A1", grounding, fixes, "")).toBe(
      "The lower bound is 12,345.",
    );
  });

  it("never lets the key out", async () => {
    const leaks = (): Promise<string> => Promise.resolve("my key is sk-secret-key");
    expect(await draftWithModel("hello", grounding, leaks, "sk-secret-key")).toBeNull();
  });
});

describe("the reply when no model key is set", () => {
  it("falls back to the rule engine and never calls the model", async () => {
    let asked = false;
    const out = await replyWithModel(
      "hello",
      "en",
      () => Promise.resolve(true),
      () => {
        asked = true;
        return Promise.resolve("hi");
      },
    );
    expect(asked).toBe(false);
    expect(out.engine).toBe("rules");
  });
});
