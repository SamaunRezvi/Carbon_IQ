import { describe, expect, it } from "vitest";
import siteMaps from "../../data/site-maps.json";
import { lookOf } from "./look";

describe("lookOf", () => {
  it("gives both Barguna sites the coastal look", () => {
    for (const site of ["Borguna East", "Borguna West"]) {
      const look = lookOf(site);
      expect(look.turf).toBeGreaterThan(0);
      expect(look.pools).toBeGreaterThan(0);
      expect(look.nipa).toBe(true);
      expect(look.note).not.toBeNull();
    }
  });

  it("draws Barguna flats higher, drier and grassier from the sea inland", () => {
    for (const site of ["Borguna East", "Borguna West"]) {
      const sea = lookOf(site, "Seaside");
      const middle = lookOf(site, "Middle");
      const land = lookOf(site, "Landward");
      expect(sea.standLevel ?? 0).toBeLessThan(middle.standLevel ?? 0);
      expect(middle.standLevel ?? 0).toBeLessThan(land.standLevel ?? 0);
      expect(sea.turf).toBeLessThan(middle.turf);
      expect(middle.turf).toBeLessThanOrEqual(land.turf);
      expect(sea.pools).toBeGreaterThan(land.pools);
      expect(sea.standSpacing).toBeLessThan(land.standSpacing);
      expect(lookOf(site, null)).toEqual(middle);
    }
  });

  it("leaves every other site as it was drawn before", () => {
    const others = Object.keys(siteMaps.sites).filter((s) => !s.startsWith("Borguna"));
    expect(others.length).toBeGreaterThan(0);
    const cases = [...others, "A site with no map"].flatMap((site) =>
      [null, "Seaside", "Middle", "Landward"].map((position) => lookOf(site, position)),
    );
    for (const look of cases) {
      expect(look).toMatchObject({
        turf: 0,
        pools: 0,
        waterColour: "#3a3626",
        standSpacing: 3.3,
        understorey: 1,
        crown: "#c9d6b4",
        tufts: 1,
        nipa: false,
        leafTintShare: 0,
        joinLand: false,
        standLevel: null,
        note: null,
      });
    }
  });
});
