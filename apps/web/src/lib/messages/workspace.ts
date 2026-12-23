import type { Locale } from "@/lib/i18n";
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

const WORDS: Readonly<Record<string, string>> = {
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

export function bangla(english: string): string | undefined {
  return WORDS[english];
}

/**
 * Turns an English sentence into the visitor's language. The English sentence is the key, so the
 * code reads as it always did; a sentence with no Bangla yet shows in English (a test fails
 * first, so that does not ship). `{name}` marks a place for a value.
 */
export type Tr = (english: string, values?: Readonly<Record<string, string | number>>) => string;

export function tx(locale: Locale): Tr {
  return (english, values) => {
    const text = locale === "bn" ? (WORDS[english] ?? english) : english;
    if (values === undefined) return text;
    return text.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));
  };
}
