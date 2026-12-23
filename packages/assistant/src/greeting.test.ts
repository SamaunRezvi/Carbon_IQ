import { describe, expect, it } from "vitest";
import { ask } from "./ask.js";
import { fixture } from "./fixtures.js";

describe("greetings and unknown questions", () => {
  it("answers a bare hello with a greeting and what can be asked", () => {
    const a = ask("hello", fixture);
    expect(a.outcome).toBe("abstain");
    expect(a.text.startsWith("Assalamu alaikum.")).toBe(true);
  });

  it("returns a salam only to a salam, in the language it came in", () => {
    expect(ask("আসসালামু আলাইকুম", fixture).text.startsWith("ওয়ালাইকুম আসসালাম।")).toBe(true);
    expect(ask("salam", fixture).text.startsWith("Wa alaikum assalam.")).toBe(true);
  });

  it("says what can be asked when nothing is known", () => {
    const a = ask("What is the price of one credit?", fixture);
    expect(a.outcome).toBe("abstain");
    expect(a.text).toContain("I will not guess.");
    expect(a.text).toContain("You can ask about");
  });
});
