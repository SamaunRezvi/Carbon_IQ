import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { tx } from "./workspace";
import { PUBLIC_BN } from "./public-bn";
import { BN_WORDS } from "./workspace-bn";

const ALL: Record<string, string> = { ...PUBLIC_BN, ...BN_WORDS };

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

  it("keeps the placeholders of the English sentence in the Bangla one", () => {
    for (const [english, bangla] of Object.entries(ALL)) {
      const names = (text: string) => (text.match(/\{\w+\}/g) ?? []).sort().join(",");
      expect(names(bangla), english).toBe(names(english));
    }
  });

  it("fills in values and falls back to English", () => {
    expect(tx("en")("Unit {code}", { code: "A1" })).toBe("Unit A1");
    expect(tx("bn")("Unit {code}", { code: "A1" })).toBe("ইউনিট A1");
    expect(tx("bn")("Not in the dictionary")).toBe("Not in the dictionary");
  });
});
