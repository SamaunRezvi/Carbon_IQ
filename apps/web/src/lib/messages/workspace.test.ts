import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  AMENDMENT_LABEL,
  DOMAIN_LABEL,
  FUEL_LABEL,
  KILN_LABEL,
  PRE_SEASON_LABEL,
  WATER_LABEL,
} from "@carbon-iq/simulator/emissions";
import { tx } from "./workspace";
import { AI_BN } from "./ai-bn";
import { FORECAST_BN } from "./forecast-bn";
import { TOUR_BN } from "./tour-bn";
import { UNLOCK_BN } from "./unlock-bn";
import { STORMS_BN } from "./storms-bn";
import { MICROALGAE_BN } from "./microalgae-bn";
import { REVIEW_BN } from "./review-bn";
import { ANALYTICS_BN } from "./analytics-bn";
import { LOOP_BN } from "./loop-bn";
import { OVERVIEW_BN } from "./overview-bn";
import { PUBLIC_BN } from "./public-bn";
import { TWIN_BN } from "./twin-bn";
import { BN_WORDS } from "./workspace-bn";
import { settingOf } from "../../components/twin/setting";
import { SURVEY_METHOD } from "../stem-inspection";
import { LOOKED_SITES, lookOf } from "../twin/look";

const ALL: Record<string, string> = {
  ...PUBLIC_BN,
  ...AI_BN,
  ...FORECAST_BN,
  ...TOUR_BN,
  ...UNLOCK_BN,
  ...STORMS_BN,
  ...REVIEW_BN,
  ...MICROALGAE_BN,
  ...ANALYTICS_BN,
  ...TWIN_BN,
  ...OVERVIEW_BN,
  ...LOOP_BN,
  ...BN_WORDS,
};

const SRC = join(__dirname, "..", "..");

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return files(path);
    return /\.tsx?$/.test(name) && !name.includes(".test.") ? [path] : [];
  });
}

describe("workspace words", () => {
  it("has Bangla for every sentence passed to tr()", () => {
    const missing = new Set<string>();
    for (const file of files(SRC)) {
      const text = readFileSync(file, "utf8");
      // Double-quoted, single-quoted and plain backtick sentences all count.
      const sentences =
        /\btr\(\s*(?:"((?:[^"\\]|\\.)*)"|'((?:[^'\\]|\\.)*)'|`((?:[^`$\\]|\\.)*)`)/g;
      for (const m of text.matchAll(sentences)) {
        const english =
          m[1] !== undefined
            ? (JSON.parse(`"${m[1]}"`) as string)
            : (m[2] ?? m[3] ?? "").replace(/\\(.)/g, "$1");
        if (!(english in ALL)) missing.add(english);
      }
    }
    expect([...missing]).toEqual([]);
  });

  it("has Bangla for sentences that reach tr() from data rather than as written words", () => {
    const fromData = [
      ...LOOKED_SITES.map((site) => lookOf(site).note).filter((n): n is string => n !== null),
      ...["Seaside", "Middle", "Landward", null].map((p) => settingOf(p, (e) => e)),
      ...["Seaside", "Middle", "Landward"].map((p) => `a ${p.toLowerCase()} plot`),
      "beside open water, as a seaside plot stands",
      "deep inside the forest, as a middle plot stands",
      "at the forest edge facing fields and villages, as a landward plot stands",
      "at the edge of the forest furthest from open water, as a landward plot stands",
      SURVEY_METHOD.period,
      "West",
      "Central",
      "East",
      "Pending",
      "Granted",
      "Withdrawn",
    ];
    expect(fromData.filter((english) => !(english in ALL))).toEqual([]);
  });

  it("uses only placeholders that the English sentence has", () => {
    for (const [english, bangla] of Object.entries(ALL)) {
      const names = (text: string): string[] => text.match(/\{\w+\}/g) ?? [];
      const allowed = names(english);
      expect(
        names(bangla).filter((n) => !allowed.includes(n)),
        english,
      ).toEqual([]);
    }
  });

  it("fills in values and falls back to English", () => {
    expect(tx("en")("Unit {code}", { code: "A1" })).toBe("Unit A1");
    expect(tx("bn")("Unit {code}", { code: "A1" })).toBe("ইউনিট A1");
    expect(tx("bn")("Not in the dictionary")).toBe("Not in the dictionary");
  });
});

describe("emission simulator choices", () => {
  it("has Bangla for every kiln, fuel, water, soil and climate choice", () => {
    const labels = [
      KILN_LABEL,
      FUEL_LABEL,
      WATER_LABEL,
      PRE_SEASON_LABEL,
      AMENDMENT_LABEL,
      DOMAIN_LABEL,
    ].flatMap((m) => Object.values(m));
    expect(labels.filter((l) => ALL[l] === undefined)).toEqual([]);
  });
});
