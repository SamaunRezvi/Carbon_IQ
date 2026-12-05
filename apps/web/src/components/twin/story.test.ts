import { describe, expect, it } from "vitest";
import type { TwinTree } from "../../lib/twin/scene";
import { storyOf } from "./story";

const tree = (species: string, dbh: number, height: number): TwinTree => ({ species, dbh, height });

const base = {
  site: "Hatiya",
  position: "Landward",
  ageYears: 35,
  surveyedAt: "2020-02-28",
  structureIndex: 162852,
  trees: [tree("Sonneratia apetala", 20, 12), tree("Excoecaria agallocha", 31.5, 14)],
  saplings: [tree("Excoecaria agallocha", 2, 1.5)],
  estimate: { point: 116936, lower: 57100 },
};

describe("storyOf", () => {
  it("tells every chapter in English and Bangla", () => {
    const story = storyOf(base);
    expect(story).toHaveLength(6);
    expect(story[0]?.bn.title).toBe("হাতিয়া");
    expect(story[0]?.en.text).toContain("28 February 2020");
    expect(story[0]?.bn.text).toContain("৩৫ বছর");
  });

  it("names the largest tree in both languages", () => {
    const largest = storyOf(base)[2];
    expect(largest?.shot).toEqual({ kind: "tree", index: 1 });
    expect(largest?.en.say).toContain("Gewa");
    expect(largest?.bn.text).toContain("গেওয়া");
    expect(largest?.bn.text).toContain("৩১.৫ সেন্টিমিটার");
  });

  it("ends the spoken story with a summary", () => {
    const last = storyOf(base).at(-1);
    expect(last?.en.say).toContain("In short");
    expect(last?.bn.say).toContain("সংক্ষেপে");
    expect(last?.en.text).not.toContain("In short");
  });

  it("does not claim a credit without an estimate", () => {
    const last = storyOf({ ...base, estimate: null }).at(-1);
    expect(last?.en.text).toContain("nothing from this plot can back a credit");
  });
});
