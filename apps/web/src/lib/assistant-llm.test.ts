import { afterEach, describe, expect, it, vi } from "vitest";
import { callModel, draftWithModel, strayFigures, type Grounding } from "./assistant-llm";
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

  it("strips markdown marks, bullets and long dashes from the reply", async () => {
    const messy = (): Promise<string> =>
      Promise.resolve("**Hello**\n* First step \u2014 open the page\n- Second step\n`done`");
    expect(await draftWithModel("hi", grounding, messy, "")).toBe(
      "Hello\nFirst step, open the page\nSecond step\ndone",
    );
  });

  it("never lets the key out", async () => {
    const leaks = (): Promise<string> => Promise.resolve("my key is sk-secret-key");
    expect(await draftWithModel("hello", grounding, leaks, "sk-secret-key")).toBeNull();
  });
});

describe("a salam nobody gave", () => {
  it("is dropped from the opening of a reply", async () => {
    const wrong = (): Promise<string> =>
      Promise.resolve("ওয়ালাইকুম আসসালাম।\n\nনিচের সীমা মানে একটা নিরাপদ পরিমাণ।");
    expect(await draftWithModel("নিচের সীমা মানে কী?", grounding, wrong, "")).toBe(
      "নিচের সীমা মানে একটা নিরাপদ পরিমাণ।",
    );
  });

  it("is kept when the person wrote a salam", async () => {
    const right = (): Promise<string> => Promise.resolve("ওয়ালাইকুম আসসালাম। বলুন।");
    expect(await draftWithModel("আসসালামু আলাইকুম", grounding, right, "")).toBe(
      "ওয়ালাইকুম আসসালাম। বলুন।",
    );
  });
});

describe("earlier questions", () => {
  it("are sent to the model as context and their figures are not stray", async () => {
    let seen = "";
    const echo = (_system: string, prompt: string): Promise<string> => {
      seen = prompt;
      return Promise.resolve("It was 77 at that site.");
    };
    const out = await draftWithModel("and now?", grounding, echo, "", [
      "What is the cover at Hatiya, 77 plots?",
    ]);
    expect(seen).toContain("EARLIER QUESTIONS");
    expect(seen).toContain("Hatiya");
    expect(out).toBe("It was 77 at that site.");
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

describe("the model call", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const ok = (text: string): Response =>
    Response.json({ candidates: [{ content: { parts: [{ text }] } }] });

  it("tries the second model when the first is busy", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_MODEL", "first-model");
    vi.stubEnv("LLM_FALLBACK_MODEL", "second-model");
    const urls: string[] = [];
    vi.stubGlobal("fetch", (url: string) => {
      urls.push(url);
      return Promise.resolve(
        url.includes("first-model") ? new Response("busy", { status: 429 }) : ok("hello"),
      );
    });
    expect(await callModel("system", "prompt")).toBe("hello");
    expect(urls.map((u) => (u.includes("first-model") ? "first" : "second"))).toEqual([
      "first",
      "second",
    ]);
  });

  it("retries without a separate system text when the model refuses it", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_MODEL", "plain-model");
    vi.stubEnv("LLM_FALLBACK_MODEL", "");
    const bodies: string[] = [];
    vi.stubGlobal("fetch", (_url: string, init: { body: string }) => {
      bodies.push(init.body);
      return Promise.resolve(
        bodies.length === 1 ? new Response("no", { status: 400 }) : ok("fine"),
      );
    });
    expect(await callModel("system text", "prompt")).toBe("fine");
    expect(bodies[0]).toContain("systemInstruction");
    expect(bodies[1]).not.toContain("systemInstruction");
    expect(bodies[1]).toContain("system text");
  });

  it("returns nothing when no key is set", async () => {
    vi.stubEnv("LLM_API_KEY", "");
    expect(await callModel("s", "p")).toBeNull();
  });
});
