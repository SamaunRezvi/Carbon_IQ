import { afterEach, describe, expect, it, vi } from "vitest";
import {
  callModel,
  callModelUntil,
  draftWithModel,
  strayFigures,
  withBrand,
  withoutStraySalam,
  type Grounding,
} from "./assistant-llm";
import { callName, replyWithModel, smallTalk } from "./assistant-reply";
import { resetPool } from "./llm-pool";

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
    resetPool();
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

  it("asks for a short thinking allowance, and drops it for a model that refuses it", async () => {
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
    expect(bodies[0]).toContain("thinkingBudget");
    expect(bodies[1]).not.toContain("thinkingBudget");
    expect(bodies[1]).toContain("systemInstruction");
  });

  it("retries without a separate system text when the model refuses it", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_MODEL", "plain-model");
    vi.stubEnv("LLM_FALLBACK_MODEL", "");
    const bodies: string[] = [];
    vi.stubGlobal("fetch", (_url: string, init: { body: string }) => {
      bodies.push(init.body);
      return Promise.resolve(bodies.length < 3 ? new Response("no", { status: 400 }) : ok("fine"));
    });
    expect(await callModel("system text", "prompt")).toBe("fine");
    expect(bodies[0]).toContain("systemInstruction");
    expect(bodies[2]).not.toContain("systemInstruction");
    expect(bodies[2]).toContain("system text");
  });

  it("leaves out the model's thinking and keeps only the written reply", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_MODEL", "one-model");
    vi.stubEnv("LLM_FALLBACK_MODEL", "");
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        Response.json({
          candidates: [
            { content: { parts: [{ text: "working it out", thought: true }, { text: "answer" }] } },
          ],
        }),
      ),
    );
    expect(await callModel("s", "p")).toBe("answer");
  });

  it("stops trying once the reply's time is up", async () => {
    vi.stubEnv("LLM_API_KEY", "key-a,key-b");
    vi.stubEnv("LLM_MODEL", "one-model");
    vi.stubEnv("LLM_FALLBACK_MODEL", "");
    let calls = 0;
    vi.stubGlobal("fetch", () => {
      calls += 1;
      return Promise.resolve(new Response("busy", { status: 503 }));
    });
    expect(await callModelUntil(Date.now() - 1)("s", "p")).toBeNull();
    expect(calls).toBe(0);
  });

  it("returns nothing when no key is set", async () => {
    vi.stubEnv("LLM_API_KEY", "");
    expect(await callModel("s", "p")).toBeNull();
  });
});

describe("greetings in a model reply", () => {
  const reply = "আসসালামু আলাইকুম। মীরসরাই খুলতে ৯টি প্লট মাপতে হবে।";

  it("keeps the greeting in the first reply of a chat", () => {
    expect(withoutStraySalam(reply, "মীরসরাই খুলতে কয়টা প্লট লাগবে?")).toBe(reply);
  });

  it("drops it later in the chat unless the person greets again", () => {
    const earlier = ["hello"];
    expect(withoutStraySalam(reply, "মীরসরাই খুলতে কয়টা প্লট লাগবে?", earlier)).toBe(
      "মীরসরাই খুলতে ৯টি প্লট মাপতে হবে।",
    );
    expect(withoutStraySalam(reply, "hello again", earlier)).toBe(reply);
  });

  it("answers a salam with a salam at any point", () => {
    const back = "ওয়ালাইকুম আসসালাম। কীভাবে সাহায্য করতে পারি?";
    expect(withoutStraySalam(back, "আসসালামু আলাইকুম", ["hello"])).toBe(back);
    expect(withoutStraySalam(back, "Mirsharai plots?")).toBe("কীভাবে সাহায্য করতে পারি?");
  });
});

describe("several keys", () => {
  afterEach(() => {
    resetPool();
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  const ok = (text: string): Response =>
    Response.json({ candidates: [{ content: { parts: [{ text }] } }] });
  const keyOf = (init: { headers: Record<string, string> }): string =>
    init.headers["x-goog-api-key"] ?? "";

  it("moves to the next key when one is at its limit, and rests the busy one", async () => {
    vi.stubEnv("LLM_API_KEY", "key-a, key-b");
    vi.stubEnv("LLM_MODEL", "one-model");
    vi.stubEnv("LLM_FALLBACK_MODEL", "");
    const used: string[] = [];
    vi.stubGlobal("fetch", (_url: string, init: { headers: Record<string, string> }) => {
      used.push(keyOf(init));
      return Promise.resolve(
        keyOf(init) === "key-a" ? new Response("busy", { status: 429 }) : ok("from b"),
      );
    });
    expect(await callModel("system", "prompt")).toBe("from b");
    expect(used).toEqual(["key-a", "key-b"]);
    used.length = 0;
    // The next call starts from key-b anyway, and key-a is resting, so it is not asked first.
    expect(await callModel("system", "prompt")).toBe("from b");
    expect(used).toEqual(["key-b"]);
  });

  it("gives up with null when every key and model fails", async () => {
    vi.stubEnv("LLM_API_KEY", "key-a,key-b");
    vi.stubEnv("LLM_MODEL", "m1,m2");
    vi.stubEnv("LLM_FALLBACK_MODEL", "");
    let calls = 0;
    vi.stubGlobal("fetch", () => {
      calls += 1;
      return Promise.resolve(new Response("busy", { status: 429 }));
    });
    expect(await callModel("system", "prompt")).toBeNull();
    expect(calls).toBe(4);
  });

  it("drops a reply that contains any of the keys", async () => {
    vi.stubEnv("LLM_API_KEY", "key-a,secret-b");
    vi.stubEnv("LLM_MODEL", "one-model");
    const leak = () => Promise.resolve("the key is secret-b");
    expect(await draftWithModel("q", grounding, leak, "")).toBeNull();
  });
});

describe("small talk", () => {
  // 03:00 UTC is 9 in the morning in Bangladesh; 17:00 UTC is 11 at night.
  const morning = new Date("2026-12-24T03:00:00Z");
  const night = new Date("2026-12-24T17:00:00Z");
  const owner = { name: "Samaun Rezvi", roles: ["landowner"] };

  it("greets by name and by the hour, then asks how it can help", () => {
    expect(smallTalk("hello", "bn", { who: owner, now: morning })?.text).toBe(
      "আসসালামু আলাইকুম, Samaun! শুভ সকাল।\nআমি C6·BD-এর সহকারী। আমি আপনাকে কীভাবে সহায়তা করতে পারি?",
    );
    expect(smallTalk("hi", "en", { who: owner, now: night })?.text).toBe(
      "Assalamu alaikum, Samaun! Good evening.\nI am the C6·BD assistant. How can I help you?",
    );
  });

  it("answers a salam, a how-are-you and a thank-you in kind", () => {
    expect(smallTalk("আসসালামু আলাইকুম", "en", { now: morning })?.text).toMatch(
      /^ওয়ালাইকুম আসসালাম! শুভ সকাল।/,
    );
    expect(smallTalk("assalamualaikum kemon achen?", "en", { now: night })?.text).toContain(
      "শুভ রাত্রি।\nআলহামদুলিল্লাহ, ভালো আছি।",
    );
    expect(smallTalk("thank you", "en", { who: owner })?.text).toMatch(
      /^You are welcome, Samaun\./,
    );
  });

  it("does not say the welcome again later in a chat", async () => {
    vi.stubEnv("LLM_API_KEY", "test-key");
    vi.stubEnv("LLM_MODEL", "one-model");
    let asked = 0;
    const generate = () => {
      asked += 1;
      return Promise.resolve("ভালো আছি, ধন্যবাদ। আপনি কেমন আছেন?");
    };
    const later = await replyWithModel(
      "kemon acho",
      "bn",
      () => Promise.resolve(true),
      generate,
      ["hello"],
      () => Promise.resolve([]),
    );
    expect(asked).toBe(1);
    expect(later.text).not.toContain("আমি C6·BD-এর সহকারী");
    expect(smallTalk("kemon acho", "bn", { again: true })?.text).toBe(
      "আলহামদুলিল্লাহ, ভালো আছি। আপনি কেমন আছেন?",
    );
    expect(smallTalk("hi", "en", { again: true })?.text).toBe("Yes, what would you like to know?");
    vi.unstubAllEnvs();
  });

  it("leaves real questions to the usual path", () => {
    expect(smallTalk("hi, how is Mirsharai doing?", "en")).toBeNull();
    expect(smallTalk("salam, Hatiya plots?", "bn")).toBeNull();
    expect(smallTalk("মিরসরাইয়ে নিম্নসীমা কতটা নির্ভরযোগ্য?", "bn")).toBeNull();
  });

  it("does not use the model or the daily allowance for a greeting", async () => {
    let asked = 0;
    const generate = () => {
      asked += 1;
      return Promise.resolve("model text");
    };
    const r = await replyWithModel("hello", "en", () => Promise.resolve(false), generate);
    expect(r.text).toMatch(/^Assalamu alaikum!/);
    expect(asked).toBe(0);
  });
});

describe("the platform's name", () => {
  it("is always written C6·BD, whatever spelling the model used", () => {
    expect(withBrand("আমি সি সিক্স বিডি-এর সহকারী।")).toBe("আমি C6·BD-এর সহকারী।");
    expect(withBrand("সি৬ বিডি তে স্বাগতম")).toBe("C6·BD তে স্বাগতম");
    expect(withBrand("Welcome to C6-BD and C6 BD and C6BD.")).toBe(
      "Welcome to C6·BD and C6·BD and C6·BD.",
    );
    expect(withBrand("C6·BD stays")).toBe("C6·BD stays");
    expect(withBrand("plot WT1P3SP1 and CO2")).toBe("plot WT1P3SP1 and CO2");
  });
});

describe("what the assistant calls a person", () => {
  it("takes the first word of the account name in any script, digits allowed", () => {
    expect(callName("Samaun Rezvi")).toBe("Samaun");
    expect(callName("Administrator-3")).toBe("Administrator-3");
    expect(callName("সামাউন রেজভী")).toBe("সামাউন");
    expect(callName("Md. Rahim Uddin")).toBe("Rahim");
    expect(callName("মোঃ করিম")).toBe("করিম");
  });

  it("leaves out what is not a name", () => {
    expect(callName("rahim@mail.test")).toBeNull();
    expect(callName("")).toBeNull();
    expect(callName("12345")).toBeNull();
  });
});
