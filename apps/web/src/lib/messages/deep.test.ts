import { describe, expect, it } from "vitest";
import { localise } from "./deep";
import { tx } from "./workspace";

describe("localise", () => {
  const option = {
    name: "Estimate",
    tooltip: {
      formatter: (p: { n: number }) => `Hatiya<br/>Estimate ${String(p.n)}<br/>Lower bound 5`,
    },
    keep: 12,
  };

  it("translates names and the text a hover function returns", () => {
    const out = localise(option, tx("bn"));
    expect(out.name).toBe("হিসাব");
    expect(out.tooltip.formatter({ n: 9 })).toBe("Hatiya<br/>হিসাব 9<br/>নিম্নসীমা 5");
    expect(out.keep).toBe(12);
  });

  it("leaves English as it is", () => {
    const out = localise(option, tx("en"));
    expect(out.tooltip.formatter({ n: 9 })).toBe("Hatiya<br/>Estimate 9<br/>Lower bound 5");
  });
});
