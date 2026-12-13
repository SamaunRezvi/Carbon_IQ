/**
 * Bangla and English. Pages that have both read the visitor's choice from a cookie; without a
 * choice, a browser that asks for Bangla first gets Bangla. Pages are moved over one by one,
 * starting with sign-in and the account page, so many pages are still English only.
 */
export type Locale = "bn" | "en";
export const LOCALES: readonly Locale[] = ["bn", "en"];
export const LOCALE_COOKIE = "c671_lang";

export const isLocale = (value: unknown): value is Locale => value === "bn" || value === "en";

/** The language a request asks for: a saved choice first, then the browser's own order. */
export function pickLocale(saved: string | undefined, acceptLanguage: string | null): Locale {
  if (isLocale(saved)) return saved;
  const first = (acceptLanguage ?? "").split(",")[0]?.trim().toLowerCase() ?? "";
  return first.startsWith("bn") ? "bn" : "en";
}

/** The name of each language in itself, for the switch. */
export const LANGUAGE_NAME: Readonly<Record<Locale, string>> = { bn: "বাংলা", en: "English" };
