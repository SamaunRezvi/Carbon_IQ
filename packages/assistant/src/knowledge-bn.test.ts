import { describe, expect, it } from "vitest";
import { ask } from "./ask.js";
import { fixture as evidence } from "./fixtures.js";
import { UNITS } from "./knowledge.js";
import { UNITS_BN } from "./knowledge-bn.js";
import { figuresIn } from "./verify.js";
import { searchKnowledge } from "./search.js";

describe("Bangla passages", () => {
  it("covers every passage", () => {
    for (const u of UNITS) expect(UNITS_BN[u.id], u.id).toBeDefined();
  });

  it("uses only figures the English passage has", () => {
    for (const u of UNITS) {
      const known = new Set(figuresIn(u.text));
      for (const f of figuresIn(UNITS_BN[u.id]?.text ?? ""))
        expect(known.has(f), `${u.id} ${f}`).toBe(true);
    }
  });

  it("answers an English question in Bangla when the page is Bangla", () => {
    const a = ask("What does the haircut mean?", evidence, undefined, "bn");
    expect(a.language).toBe("bn");
    expect(a.outcome).toBe("answer");
    expect(a.text).toContain("আটকে রাখা অংশ");
  });

  it("finds a passage from a Bangla question", () => {
    expect(searchKnowledge("প্লট আবার মাপলে কী হয়?")[0]?.unit.id).toBe("K-025");
    expect(searchKnowledge("লেজার কীভাবে জালিয়াতি ধরে?")[0]?.unit.id).toBe("K-004");
  });

  it("does not match on words that are in nearly every passage", () => {
    expect(searchKnowledge("কার্বন ক্রেডিটের দাম কত হবে?")).toHaveLength(0);
    expect(searchKnowledge("How many trees are on the site?")).toHaveLength(0);
  });
});
