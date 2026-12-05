import { describe, expect, it } from "vitest";
import { indicate, plantProblem, structureIndex, type Stand } from "./my-plot";

const stands: Stand[] = [
  { site: "Hatiya", position: "Landward", ageYears: 20, point: 50000 },
  { site: "Hatiya", position: "Landward", ageYears: 40, point: 90000 },
  { site: "Hatiya", position: "Landward", ageYears: 40, point: 90000 },
  { site: "Hatiya", position: "Middle", ageYears: 30, point: 70000 },
];

describe("structureIndex", () => {
  it("adds diameter squared times height over trees only", () => {
    expect(
      structureIndex([
        { species: "A", dbh: 10, height: 5, sapling: false },
        { species: "A", dbh: 2, height: 1, sapling: true },
      ]),
    ).toBe(500);
  });
});

describe("plantProblem", () => {
  it("rejects sizes outside the limits", () => {
    expect(plantProblem({ species: "A", dbh: 0, height: 5, sapling: false })).toMatch(/Diameter/);
    expect(plantProblem({ species: "A", dbh: 10, height: 90, sapling: false })).toMatch(/Height/);
    expect(plantProblem({ species: "A", dbh: 10, height: 5, sapling: false })).toBeNull();
  });
});

describe("indicate", () => {
  it("reads between the two nearest surveyed ages", () => {
    const r = indicate({ site: "Hatiya", position: "Landward", ageYears: 30 }, stands, 0.7);
    expect(r?.point).toBe(70000);
    expect(r?.from).toEqual([20, 40]);
    expect(r?.outside).toBe(false);
    expect(r?.lower).toBeCloseTo(70000 * Math.exp(-0.7));
  });

  it("holds the nearest age rather than extrapolating", () => {
    const r = indicate({ site: "Hatiya", position: "Landward", ageYears: 55 }, stands, 0.7);
    expect(r?.point).toBe(90000);
    expect(r?.outside).toBe(true);
  });

  it("falls back to any position at the site, and says so", () => {
    const r = indicate({ site: "Hatiya", position: "Seaside", ageYears: 30 }, stands, 0.7);
    expect(r?.anyPosition).toBe(true);
    expect(r?.stands).toBe(4);
  });

  it("gives nothing for a site without estimates", () => {
    expect(indicate({ site: "Elsewhere", position: "Middle", ageYears: 30 }, stands, 0.7)).toBe(
      null,
    );
  });
});
