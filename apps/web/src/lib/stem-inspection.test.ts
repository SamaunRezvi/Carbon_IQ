import { describe, expect, it } from "vitest";
import { flagged, methodLines, stemChecks } from "./stem-inspection";
import { saplingsOf, treesOf } from "./trees";
import plots from "../data/plots.json";

describe("stem inspection", () => {
  it("passes a tree of 10 cm or more and flags one under it", () => {
    expect(stemChecks("tree", { dbh: 10, height: 8 })[0]?.ok).toBe(true);
    expect(stemChecks("tree", { dbh: 9.9, height: 8 })[0]?.ok).toBe(false);
  });

  it("checks a sapling's diameter and height", () => {
    expect(flagged("sapling", { dbh: 4, height: 2.5 })).toBe(false);
    expect(flagged("sapling", { dbh: 12, height: 2.5 })).toBe(true);
    expect(flagged("sapling", { dbh: 2, height: 1.37 })).toBe(true);
  });

  it("finds only the two short saplings of ET3P1SP2 in the published data", () => {
    const hits: string[] = [];
    for (const f of plots.features) {
      const id = f.properties.id;
      treesOf(id).forEach((t, i) => {
        if (flagged("tree", t)) hits.push(`${id} T${String(i + 1)}`);
      });
      saplingsOf(id).forEach((t, i) => {
        if (flagged("sapling", t)) hits.push(`${id} S${String(i + 1)}`);
      });
    }
    expect(hits).toEqual(["ET3P1SP2 S10", "ET3P1SP2 S11"]);
  });

  it("says what the paper leaves out", () => {
    expect(methodLines("tree").join(" ")).toContain("do not say");
    expect(methodLines("sapling")[0]).toContain("3 m radius");
  });
});
