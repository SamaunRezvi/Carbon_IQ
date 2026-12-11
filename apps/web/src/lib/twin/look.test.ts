import { describe, expect, it } from "vitest";
import siteMaps from "../../data/site-maps.json";
import { LOOKED_SITES, lookOf } from "./look";

const MAPPED = Object.keys(siteMaps.sites);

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

  it("gives every mapped site a look of its own, with a note", () => {
    expect(MAPPED.length).toBeGreaterThan(0);
    for (const site of MAPPED) {
      expect(LOOKED_SITES).toContain(site);
      expect(lookOf(site).note).not.toBeNull();
    }
  });

  it("draws no two places alike", () => {
    // The two Barguna sites are one stretch of coast and share its look.
    const places = MAPPED.filter((s) => s !== "Borguna West");
    for (const a of places) {
      for (const b of places) {
        if (a >= b) continue;
        expect(lookOf(a), `${a} and ${b}`).not.toEqual(lookOf(b));
        expect(lookOf(a).note).not.toBe(lookOf(b).note);
      }
    }
    expect(lookOf("Borguna East")).toEqual(lookOf("Borguna West"));
  });

  it("draws the flats higher, drier and grassier from the sea inland at every site", () => {
    for (const site of MAPPED) {
      const sea = lookOf(site, "Seaside");
      const middle = lookOf(site, "Middle");
      const land = lookOf(site, "Landward");
      expect(sea.standLevel ?? 0).toBeLessThan(middle.standLevel ?? 0);
      expect(middle.standLevel ?? 0).toBeLessThan(land.standLevel ?? 0);
      expect(sea.turf).toBeLessThanOrEqual(middle.turf);
      expect(middle.turf).toBeLessThanOrEqual(land.turf);
      expect(sea.pools).toBeGreaterThan(land.pools);
      expect(sea.channels).toBeGreaterThanOrEqual(land.channels);
      expect(sea.standSpacing).toBeLessThan(land.standSpacing);
      expect(sea.understorey).toBeLessThan(land.understorey);
      expect(lookOf(site, null)).toEqual(middle);
    }
  });

  it("puts what each place is known for in its own look", () => {
    expect(lookOf("Nijhum Dwip").deer).toBeGreaterThan(0);
    expect(lookOf("Hatiya").buffalo).toBeGreaterThan(0);
    expect(lookOf("Moheshkhali").saltPans).toBe(true);
    expect(lookOf("Gorakghata").boats).toBeGreaterThan(0);
    for (const site of ["Sitakunda", "Mirsharai", "Moheshkhali", "Gorakghata"]) {
      expect(lookOf(site).hills).not.toBeNull();
    }
    for (const site of ["Borguna East", "Hatiya", "Nijhum Dwip", "Sundarbans Delta"]) {
      expect(lookOf(site).hills).toBeNull();
    }
    expect(lookOf("Sitakunda").channels).toBe(1);
  });

  it("leaves a site with no look as it was drawn before", () => {
    for (const position of [null, "Seaside", "Middle", "Landward"]) {
      expect(lookOf("A site with no map", position)).toMatchObject({
        turf: 0,
        pools: 0,
        channels: 0,
        mudTint: "#ffffff",
        waterColour: "#3a3626",
        standSpacing: 3.3,
        understorey: 1,
        crown: "#c9d6b4",
        tufts: 1,
        nipa: false,
        leafTintShare: 0,
        joinLand: false,
        standLevel: null,
        deer: 0,
        buffalo: 0,
        saltPans: false,
        boats: 0,
        hills: null,
        note: null,
      });
    }
  });
});
