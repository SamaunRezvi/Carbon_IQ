import { describe, expect, it } from "vitest";
import { plots } from "./plots";
import { regrowthCheck } from "./regrowth";

const plot = plots.features
  .map((f) => f.properties)
  .find((p) => p.id.startsWith("C") && p.surveyedAt !== null && p.ageYears !== null);
const id = plot?.id ?? "";
const first = plot?.structureIndex ?? 0;
const later = (years: number): string =>
  new Date(Date.parse(plot?.surveyedAt ?? "2020-01-01") + years * 365.25 * 86400000)
    .toISOString()
    .slice(0, 10);

describe("regrowth check", () => {
  it("flags a plot measured lower than its first survey as a loss", () => {
    expect(regrowthCheck(id, first * 0.8, later(3))?.status).toBe("loss");
  });

  it("expects growth along the curve and passes a plot that grew", () => {
    const r = regrowthCheck(id, first * 2, later(5));
    expect(r?.expected ?? 0).toBeGreaterThan(first);
    expect(r?.status).toBe("ok");
  });

  it("flags a fast-growing plot that grew less than the cautious expectation", () => {
    const young = plots.features
      .map((f) => f.properties)
      .find((p) => p.id.startsWith("W") && p.surveyedAt !== null && (p.ageYears ?? 99) <= 20);
    const on = new Date(Date.parse(young?.surveyedAt ?? "") + 20 * 365.25 * 86400000)
      .toISOString()
      .slice(0, 10);
    const r = regrowthCheck(young?.id ?? "", (young?.structureIndex ?? 0) * 1.01, on);
    expect(r?.cautious ?? 0).toBeGreaterThan((young?.structureIndex ?? 0) * 1.01);
    expect(r?.status).toBe("below");
  });

  it("has nothing for an unknown plot", () => {
    expect(regrowthCheck("XX9P9SP9", 1, "2026-01-01")).toBeNull();
  });
});
