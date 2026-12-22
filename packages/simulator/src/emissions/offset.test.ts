import { describe, expect, it } from "vitest";
import { EXAMPLE, hectaresToBalance, simulate } from "./index.js";

describe("hectaresToBalance", () => {
  it("balances the example emissions with the area it reports", () => {
    const result = simulate(EXAMPLE);
    const need = hectaresToBalance(result.emissions, "tropical-wet", true);
    const again = simulate({
      ...EXAMPLE,
      mangrove: { hectares: need.point, domain: "tropical-wet", planted: true },
    });
    expect(again.removals.point).toBeCloseTo(result.emissions.point, 6);
  });

  it("gives a wider range than the point and never a smaller least than most", () => {
    const result = simulate(EXAMPLE);
    const need = hectaresToBalance(result.emissions, "tropical-wet", true);
    expect(need.least).toBeLessThan(need.point);
    expect(need.most).toBeGreaterThan(need.point);
  });

  it("needs more land where the stand is not planted, since no soil carbon is gained", () => {
    const result = simulate(EXAMPLE);
    const planted = hectaresToBalance(result.emissions, "tropical-wet", true);
    const natural = hectaresToBalance(result.emissions, "tropical-wet", false);
    expect(natural.point).toBeGreaterThan(planted.point);
  });

  it("needs no land for no emission", () => {
    const zero = { point: 0, low: 0, high: 0 };
    expect(hectaresToBalance(zero, "tropical-wet", true).point).toBe(0);
  });
});
