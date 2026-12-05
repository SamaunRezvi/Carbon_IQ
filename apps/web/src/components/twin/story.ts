import { localName } from "@/lib/local-names";
import type { Shot, TwinTree } from "@/lib/twin/scene";

export interface Chapter {
  readonly shot: Shot;
  readonly seconds: number;
  readonly title: string;
  readonly text: string;
}

interface StoryInput {
  readonly site: string;
  readonly position: string | null;
  readonly ageYears: number | null;
  readonly surveyedAt: string | null;
  readonly structureIndex: number;
  readonly trees: readonly TwinTree[];
  readonly saplings: readonly TwinTree[];
  readonly estimate: { readonly point: number; readonly lower: number } | null;
}

const whole = (v: number): string => Math.round(v).toLocaleString("en");

/**
 * The plot told as a short film. Every figure in it comes from the survey record or the
 * published estimate for this plot; nothing is added for effect.
 */
export function storyOf(p: StoryInput): Chapter[] {
  const zone = p.position === null ? "an unrecorded part" : `the ${p.position.toLowerCase()} zone`;
  const age = p.ageYears === null ? "of unrecorded age" : `${String(p.ageYears)} years old`;
  const when = p.surveyedAt === null ? "on a date not recorded" : `on ${p.surveyedAt}`;
  const all = [...p.trees, ...p.saplings];

  let biggest = 0;
  p.trees.forEach((t, i) => {
    const best = p.trees[biggest];
    if (best !== undefined && t.dbh * t.dbh * t.height > best.dbh * best.dbh * best.height) {
      biggest = i;
    }
  });
  const big = p.trees[biggest];

  const counts = new Map<string, number>();
  for (const t of all) counts.set(t.species, (counts.get(t.species) ?? 0) + 1);
  const [topName, topCount] = [...counts].sort((a, b) => b[1] - a[1])[0] ?? ["", 0];
  const local = (name: string): string => {
    const l = localName(name);
    return l === null ? name : `${name} (${l})`;
  };

  const chapters: Chapter[] = [
    {
      shot: { kind: "establish" },
      seconds: 8,
      title: p.site,
      text: `A planted mangrove stand in ${zone} of the tidal flat, ${age} when a field team surveyed it ${when}.`,
    },
    {
      shot: { kind: "approach" },
      seconds: 7,
      title: "The survey plot",
      text: `The team marked out this subplot and measured every plant inside it: ${String(p.trees.length)} trees and ${String(p.saplings.length)} saplings, each with its species, stem diameter and height.`,
    },
  ];
  if (big !== undefined) {
    chapters.push({
      shot: { kind: "tree", index: biggest },
      seconds: 9,
      title: `Tree ${String(biggest + 1)}, the largest here`,
      text: `${local(big.species)}: ${String(big.dbh)} cm across at 1.3 m and ${String(big.height)} m tall. The yellow band marks the height where the diameter is taken.`,
    });
  }
  chapters.push(
    {
      shot: { kind: "canopy" },
      seconds: 8,
      title: "Under the canopy",
      text:
        counts.size === 1
          ? `Every plant in this plot is ${local(topName)}.`
          : `${String(counts.size)} species share this plot. The most common is ${local(topName)}, with ${String(topCount)} of ${String(all.length)} plants.`,
    },
    {
      shot: { kind: "rise" },
      seconds: 7,
      title: "From trees to an estimate",
      text:
        p.estimate === null
          ? `Diameter squared times height, added over the plot, gives a structure index of ${whole(p.structureIndex)}. No stand age or tidal position is on record, so no estimate was made.`
          : `Diameter squared times height, added over the plot, gives a structure index of ${whole(p.structureIndex)}. A model fitted on other sites estimates ${whole(p.estimate.point)} for this stand.`,
    },
    {
      shot: { kind: "orbit" },
      seconds: 10,
      title: "What could be credited",
      text:
        p.estimate === null
          ? "Without an estimate, nothing from this plot can back a credit yet."
          : `Only the lower bound, ${whole(p.estimate.lower)} (${((p.estimate.lower / p.estimate.point) * 100).toFixed(1)}% of the estimate), could back a credit. The other ${whole(p.estimate.point - p.estimate.lower)} is withheld until more evidence comes in.`,
    },
  );
  return chapters;
}
