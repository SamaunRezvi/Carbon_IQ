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

  it("leaves every other site as it was drawn before", () => {
    const others = Object.keys(siteMaps.sites).filter((s) => !s.startsWith("Borguna"));
    expect(others.length).toBeGreaterThan(0);
    for (const site of [...others, "A site with no map"]) {
      expect(lookOf(site)).toMatchObject({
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
        note: null,
      });
    }
  });
});
