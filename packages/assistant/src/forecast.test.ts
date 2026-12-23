import { describe, expect, it } from "vitest";
import { ask } from "./ask.js";
import { fixture } from "./fixtures.js";

describe("credit forecast", () => {
  it("gives the credit at the lower bound up to 20 years for every offered site", () => {
    const a = ask("What will the credit be in 20 years?", fixture);
    expect(a.outcome).toBe("answer");
    expect(a.citations).toContain("forecast");
    expect(a.text).toContain("in 20 years 154");
    expect(a.text).toContain("44 in 20 years");
    expect(a.text).toContain("never issued in advance");
  });

  it("reads one named site", () => {
    const a = ask("Forecast for Hatiya?", fixture);
    expect(a.citations).toEqual(["forecast:Hatiya"]);
    expect(a.text).toContain("now 110");
  });

  it("says why a site below the target has no forecast credit", () => {
    const a = ask("What is the credit forecast for Mirsharai?", fixture);
    expect(a.outcome).toBe("answer");
    expect(a.text).toContain("65.0%");
    expect(a.text).toContain("not offered now");
  });

  it("answers a Bangla and a Banglish question about later years", () => {
    const bn = ask("২০ বছর পর ক্রেডিট কত হবে?", fixture);
    expect(bn.language).toBe("bn");
    expect(bn.text).toContain("নিচের সীমায় প্রোটোটাইপ ক্রেডিট");
    expect(ask("20 bochor por credit koto hobe", fixture).citations).toContain("forecast");
  });

  it("gives one plot its own forecast", () => {
    const a = ask("CT1P1SP1 20 bochor por credit koto?", fixture);
    expect(a.citations).toEqual(["forecast:CT1P1SP1"]);
    expect(a.text).toContain("in 20 years 165");
  });

  it("says a plot that is not offered has no forecast credit", () => {
    const a = ask("What is the estimate for WT1P3SP1 in 20 years?", fixture);
    expect(a.citations).toEqual(["forecast:WT1P3SP1"]);
    expect(a.text).toContain("not offered now");
  });

  it("reads site names written in Bangla or Banglish", () => {
    expect(ask("হাতিয়া সাইটের কভারেজ কত?", fixture).citations).toEqual(["site:Hatiya"]);
    expect(ask("হাতিয়া তে ২০ বছর পর ক্রেডিট কত?", fixture).citations).toEqual(["forecast:Hatiya"]);
    expect(ask("hatia coverage koto?", fixture).citations).toEqual(["site:Hatiya"]);
  });
});
