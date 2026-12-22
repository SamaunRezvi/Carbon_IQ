import { describe, expect, it } from "vitest";
import { driversOf, report, signedPercent } from "./estimates";

describe("plot drivers", () => {
  it("covers every modelled plot", () => {
    for (const p of report.plots) expect(driversOf(p.id), p.id).not.toBeNull();
  });

  it("writes a sign on every share", () => {
    expect(signedPercent(0.214)).toBe("+21%");
    expect(signedPercent(-0.312)).toBe("-31%");
  });
});
