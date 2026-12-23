import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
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
      for (const m of text.matchAll(/\btr\(\s*"((?:[^"\\]|\\.)*)"/g)) {
        const english = JSON.parse(`"${m[1] ?? ""}"`) as string;
        if (!(english in ALL)) missing.add(english);
      }
    }
    expect([...missing]).toEqual([]);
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
