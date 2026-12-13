import type { Locale } from "@/lib/i18n";
import { BN_WORDS } from "./workspace-bn";

/**
 * Turns an English sentence into the visitor's language. The English sentence is the key, so the
 * code reads as it always did; a sentence with no Bangla yet shows in English (a test fails
 * first, so that does not ship). `{name}` marks a place for a value.
 */
export type Tr = (english: string, values?: Readonly<Record<string, string | number>>) => string;

export function tx(locale: Locale): Tr {
  return (english, values) => {
    const text = locale === "bn" ? (BN_WORDS[english] ?? english) : english;
    if (values === undefined) return text;
    return text.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));
  };
}
