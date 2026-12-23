import { describe, expect, it } from "vitest";
import { report } from "./estimates";
import { siteStorms, STORM_YEARS } from "./storms";

describe("storm exposure", () => {
  const sites = siteStorms();

  it("covers every modelled site", () => {
    for (const s of report.sites)
      expect(
        sites.some((x) => x.site === s.site),
        s.site,
      ).toBe(true);
  });

  it("counts a hurricane-force storm only where gale force also reached", () => {
    for (const s of sites) {
      for (const h of s.hurricane) {
        expect(s.gale.some((g) => g.year === h.year && g.name === h.name)).toBe(true);
      }
      for (const g of s.gale) {
        expect(g.year).toBeGreaterThanOrEqual(STORM_YEARS.first);
        expect(g.year).toBeLessThanOrEqual(STORM_YEARS.last);
      }
    }
  });

  it("finds Sidr at the Borguna sites, as recorded in 2007", () => {
    const east = sites.find((s) => s.site === "Borguna East");
    expect(east?.hurricane.some((h) => h.year === 2007 && h.name === "Sidr")).toBe(true);
  });
});
