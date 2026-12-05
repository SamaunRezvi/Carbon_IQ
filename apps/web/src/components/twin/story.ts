import { banglaName, localName } from "../../lib/local-names";
import type { Shot, TwinTree } from "@/lib/twin/scene";

export type Tongue = "en" | "bn";

/** One chapter in one language: the caption on screen and the line read aloud. */
export interface Line {
  readonly title: string;
  readonly text: string;
  readonly say: string;
}

export interface Chapter {
  readonly shot: Shot;
  readonly seconds: number;
  readonly en: Line;
  readonly bn: Line;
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
  /** A plot the visitor entered themselves rather than one a field team surveyed. */
  readonly userMade?: boolean;
}

const SITE_BN: Readonly<Record<string, string>> = {
  "Borguna East": "বরগুনা পূর্ব",
  "Borguna West": "বরগুনা পশ্চিম",
  Gorakghata: "গোরকঘাটা",
  Hatiya: "হাতিয়া",
  Mirsharai: "মীরসরাই",
  Moheshkhali: "মহেশখালী",
  "Nijhum Dwip": "নিঝুম দ্বীপ",
  Sitakunda: "সীতাকুণ্ড",
  "Sundarbans Delta": "সুন্দরবন ব-দ্বীপ",
};

const ZONE_BN: Readonly<Record<string, string>> = {
  Seaside: "সাগরের দিকের অংশে",
  Middle: "মাঝের অংশে",
  Landward: "স্থলের দিকের অংশে",
};

const whole = (v: number): string => Math.round(v).toLocaleString("en");
const wholeBn = (v: number): string => Math.round(v).toLocaleString("bn-BD");
const numBn = (v: number): string => v.toLocaleString("bn-BD", { maximumFractionDigits: 1 });
const countBn = (v: number): string => v.toLocaleString("bn-BD");

function day(iso: string, locale: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString(locale, {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
}

const same = (title: string, text: string): Line => ({ title, text, say: text });

/**
 * The plot told as a short film, in English and Bangla. Every figure in it comes from the
 * survey record or the published estimate for this plot; nothing is added for effect.
 */
export function storyOf(p: StoryInput): Chapter[] {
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
  const named = (name: string): string => {
    const l = localName(name);
    return l === null ? name : `${name} (${l})`;
  };
  const spoken = (name: string): string => localName(name) ?? name;
  const namedBn = (name: string): string => banglaName(name) ?? name;

  const siteBn = SITE_BN[p.site] ?? p.site;
  const trees = String(p.trees.length);
  const saplings = String(p.saplings.length);

  // Opening.
  const zone = p.position === null ? "an unrecorded part" : `the ${p.position.toLowerCase()} zone`;
  const age = p.ageYears === null ? "of unrecorded age" : `${String(p.ageYears)} years old`;
  const when =
    p.surveyedAt === null ? "on a date not recorded" : `on ${day(p.surveyedAt, "en-GB")}`;
  const zoneBn =
    p.position === null ? "এমন অংশে, যার অবস্থান লেখা নেই" : (ZONE_BN[p.position] ?? p.position);
  const whenBn =
    p.surveyedAt === null
      ? "জরিপের তারিখ লেখা নেই।"
      : `${day(p.surveyedAt, "bn-BD")} তারিখে মাঠ দল এটি জরিপ করে।`;
  const ageBn =
    p.ageYears === null ? " বনের বয়স লেখা নেই।" : ` তখন বনের বয়স ছিল ${countBn(p.ageYears)} বছর।`;

  const user = p.userMade === true;
  const ageText = p.ageYears === null ? "" : `, ${String(p.ageYears)} years old`;
  const ageTextBn = p.ageYears === null ? "" : `, বয়স ${countBn(p.ageYears)} বছর`;
  const chapters: Chapter[] = user
    ? [
        {
          shot: { kind: "establish" },
          seconds: 8,
          en: same(
            `Your plot at ${p.site}`,
            `A mangrove stand you described in ${zone} of the tidal flat${ageText}. The trees are your numbers; the place around them is drawn.`,
          ),
          bn: same(
            `আপনার প্লট, ${siteBn}`,
            `জোয়ার-ভাটার চরের ${zoneBn} আপনার বর্ণনা করা একটি ম্যানগ্রোভ বন${ageTextBn}। গাছগুলো আপনার দেওয়া মাপে, চারপাশটা আঁকা।`,
          ),
        },
        {
          shot: { kind: "approach" },
          seconds: 7,
          en: same(
            "What you entered",
            `You entered ${trees} trees and ${saplings} saplings, each with its species, stem diameter and height.`,
          ),
          bn: same(
            "আপনি যা দিয়েছেন",
            `আপনি ${countBn(p.trees.length)}টি গাছ আর ${countBn(p.saplings.length)}টি চারা দিয়েছেন, প্রতিটির প্রজাতি, কাণ্ডের ব্যাস আর উচ্চতাসহ।`,
          ),
        },
      ]
    : [
        {
          shot: { kind: "establish" },
          seconds: 8,
          en: same(
            p.site,
            `A planted mangrove stand in ${zone} of the tidal flat, ${age} when a field team surveyed it ${when}.`,
          ),
          bn: same(siteBn, `জোয়ার-ভাটার চরের ${zoneBn} একটি রোপিত ম্যানগ্রোভ বন। ${whenBn}${ageBn}`),
        },
        {
          shot: { kind: "approach" },
          seconds: 7,
          en: same(
            "The survey plot",
            `The team marked out this subplot and measured every plant inside it: ${trees} trees and ${saplings} saplings, each with its species, stem diameter and height.`,
          ),
          bn: same(
            "জরিপের প্লট",
            `দলটি এই ছোট প্লটটি চিহ্নিত করে ভেতরের প্রতিটি গাছ মেপেছে: ${countBn(p.trees.length)}টি গাছ আর ${countBn(p.saplings.length)}টি চারা, প্রতিটির প্রজাতি, কাণ্ডের ব্যাস আর উচ্চতাসহ।`,
          ),
        },
      ];

  if (big !== undefined) {
    const n = biggest + 1;
    chapters.push({
      shot: { kind: "tree", index: biggest },
      seconds: 9,
      en: {
        title: `Tree ${String(n)}, the largest here`,
        text: `${named(big.species)}: ${String(big.dbh)} cm across at 1.3 m and ${String(big.height)} m tall. The yellow band marks the height where the diameter is taken.`,
        say: `Tree ${String(n)} is the largest here, a ${spoken(big.species)}, ${String(big.dbh)} centimetres across and ${String(big.height)} metres tall. The yellow band marks where the diameter is measured, one point three metres above the ground.`,
      },
      bn: {
        title: `${countBn(n)} নম্বর গাছ, এখানকার সবচেয়ে বড়`,
        text: `${namedBn(big.species)}: মাটি থেকে ১.৩ মিটার উঁচুতে কাণ্ডের ব্যাস ${numBn(big.dbh)} সেন্টিমিটার, আর গাছটি ${numBn(big.height)} মিটার লম্বা। হলুদ দাগটি দেখায় কোথায় ব্যাস মাপা হয়।`,
        say: `${countBn(n)} নম্বর গাছটি এখানকার সবচেয়ে বড়, একটি ${namedBn(big.species)} গাছ। কাণ্ডের ব্যাস ${numBn(big.dbh)} সেন্টিমিটার, আর উচ্চতা ${numBn(big.height)} মিটার। হলুদ দাগটি দেখায়, মাটি থেকে এক দশমিক তিন মিটার উঁচুতে ব্যাস মাপা হয়।`,
      },
    });
  }

  const single = counts.size === 1;
  chapters.push({
    shot: { kind: "canopy" },
    seconds: 8,
    en: {
      title: "Under the canopy",
      text: single
        ? `Every plant in this plot is ${named(topName)}.`
        : `${String(counts.size)} species share this plot. The most common is ${named(topName)}, with ${String(topCount)} of ${String(all.length)} plants.`,
      say: single
        ? `Every plant in this plot is ${spoken(topName)}.`
        : `${String(counts.size)} species share this plot. The most common is ${spoken(topName)}, with ${String(topCount)} of ${String(all.length)} plants.`,
    },
    bn: same(
      "ছাউনির নিচে",
      single
        ? `এই প্লটের সব গাছই ${namedBn(topName)}।`
        : `এই প্লটে ${countBn(counts.size)}টি প্রজাতি একসাথে আছে। সবচেয়ে বেশি ${namedBn(topName)}, মোট ${countBn(all.length)}টির মধ্যে ${countBn(topCount)}টি।`,
    ),
  });

  const index = whole(p.structureIndex);
  const indexBn = wholeBn(p.structureIndex);
  const e = p.estimate;
  chapters.push({
    shot: { kind: "rise" },
    seconds: 7,
    en: same(
      "From trees to an estimate",
      e === null
        ? `Diameter squared times height, added over the plot, gives a structure index of ${index}. No stand age or tidal position is on record, so no estimate was made.`
        : user
          ? `Diameter squared times height, added over your trees, gives a structure index of ${index}. Surveyed stands like this one point to about ${whole(e.point)} for a stand of this age and place.`
          : `Diameter squared times height, added over the plot, gives a structure index of ${index}. A model fitted on other sites estimates ${whole(e.point)} for this stand.`,
    ),
    bn: same(
      "গাছ থেকে হিসাব",
      e === null
        ? `ব্যাসের বর্গকে উচ্চতা দিয়ে গুণ করে পুরো প্লটে যোগ করলে কাঠামো সূচক হয় ${indexBn}। বনের বয়স বা জোয়ারের অবস্থান লেখা নেই, তাই কোনো হিসাব করা হয়নি।`
        : user
          ? `ব্যাসের বর্গকে উচ্চতা দিয়ে গুণ করে আপনার গাছগুলোতে যোগ করলে কাঠামো সূচক হয় ${indexBn}। এমন বয়স আর জায়গার জরিপ করা বনগুলো দেখে এই বনের জন্য আনুমানিক ${wholeBn(e.point)} পাওয়া যায়।`
          : `ব্যাসের বর্গকে উচ্চতা দিয়ে গুণ করে পুরো প্লটে যোগ করলে কাঠামো সূচক হয় ${indexBn}। অন্য এলাকার তথ্যে তৈরি একটি মডেল এই বনের জন্য ${wholeBn(e.point)} হিসাব করেছে।`,
    ),
  });

  if (e === null) {
    chapters.push({
      shot: { kind: "orbit" },
      seconds: 10,
      en: same(
        "What could be credited",
        user
          ? "No surveyed stand at this site has an estimate, so there is no indicative figure for it."
          : "Without an estimate, nothing from this plot can back a credit yet.",
      ),
      bn: same("কতটুকু ক্রেডিট হতে পারে", "হিসাব না থাকায় এই প্লট থেকে এখনো কোনো ক্রেডিট দেওয়া যায় না।"),
    });
    return chapters;
  }

  const share = (e.lower / e.point) * 100;
  const en = user
    ? `The indicative lower bound is ${whole(e.lower)}, ${share.toFixed(1)}% of the figure above. It is a guide, not a credit: a credit needs a field team to survey the plot first.`
    : `Only the lower bound, ${whole(e.lower)} (${share.toFixed(1)}% of the estimate), could back a credit. The other ${whole(e.point - e.lower)} is withheld until more evidence comes in.`;
  const bn = user
    ? `আনুমানিক নিম্নসীমা ${wholeBn(e.lower)}, ওপরের হিসাবের ${numBn(Number(share.toFixed(1)))}%। এটি শুধু একটি ধারণা, ক্রেডিট নয়: ক্রেডিটের জন্য আগে মাঠ দলকে প্লটটি জরিপ করতে হবে।`
    : `শুধু নিম্নসীমা, ${wholeBn(e.lower)} (হিসাবের ${numBn(Number(share.toFixed(1)))}%), ক্রেডিটের ভিত্তি হতে পারে। বাকি ${wholeBn(e.point - e.lower)} আরও প্রমাণ না আসা পর্যন্ত আটকে রাখা হয়েছে।`;
  chapters.push({
    shot: { kind: "orbit" },
    seconds: 10,
    en: {
      title: user ? "An indicative figure" : "What could be credited",
      text: en,
      say: user
        ? `${en} In short: ${trees} trees and ${saplings} saplings, a structure index of ${index}, and an indicative lower bound of ${whole(e.lower)}.`
        : `${en} In short: ${trees} trees and ${saplings} saplings, a structure index of ${index}, and a lower bound of ${whole(e.lower)} that could back a credit.`,
    },
    bn: {
      title: user ? "একটি আনুমানিক হিসাব" : "কতটুকু ক্রেডিট হতে পারে",
      text: bn,
      say: user
        ? `${bn} সংক্ষেপে: ${countBn(p.trees.length)}টি গাছ, ${countBn(p.saplings.length)}টি চারা, কাঠামো সূচক ${indexBn}, আর আনুমানিক নিম্নসীমা ${wholeBn(e.lower)}।`
        : `${bn} সংক্ষেপে: ${countBn(p.trees.length)}টি গাছ, ${countBn(p.saplings.length)}টি চারা, কাঠামো সূচক ${indexBn}, আর ক্রেডিটের ভিত্তি হতে পারে এমন নিম্নসীমা ${wholeBn(e.lower)}।`,
    },
  });
  return chapters;
}
