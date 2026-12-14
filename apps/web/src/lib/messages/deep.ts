import type { Tr } from "./workspace";

/**
 * Words that appear inside chart hover boxes, which are built as strings by functions. They are
 * replaced where they stand, longest first, so a hover box reads in the page language too.
 */
const HOVER_WORDS: [string, string][] = [
  ["of submissions", "জমার"],
  ["t CO2e a year", "t CO2e বছরে"],
  ["95% interval", "৯৫% ব্যবধান"],
  ["Lower bound", "নিম্নসীমা"],
  ["Median index", "মধ্যমান সূচক"],
  ["Structure index", "কাঠামো সূচক"],
  ["Estimate", "হিসাব"],
  ["Measured", "মাপা"],
  ["Predicted", "পূর্বাভাস"],
  ["Withheld", "বাদ রাখা"],
  ["Target", "লক্ষ্য"],
  ["Index", "সূচক"],
  ["Age", "বয়স"],
  ["years", "বছর"],
  ["plots", "টি প্লট"],
];
HOVER_WORDS.sort((a, b) => b[0].length - a[0].length);

function hoverText(text: string, tr: Tr): string {
  const bangla = tr("Home") !== "Home";
  return text
    .split("<br/>")
    .map((segment) => {
      const whole = tr(segment);
      if (whole !== segment) return whole;
      const colon = segment.indexOf(": ");
      const head = colon < 0 ? "" : tr(segment.slice(0, colon));
      const rest = colon < 0 ? segment : segment.slice(colon + 2);
      let out = rest;
      if (bangla) {
        for (const [english, translated] of HOVER_WORDS) {
          out = out.replace(new RegExp(`\\b${english}\\b`, "g"), translated);
        }
      }
      return colon < 0 ? out : `${head}: ${out}`;
    })
    .join("<br/>");
}

const HOVER_KEYS = new Set(["formatter", "valueFormatter"]);

/**
 * Translates every string inside a chart option or table that has a Bangla sentence, and leaves
 * the rest (numbers, colours, site names) as they are. Hover functions have their text
 * translated after they run. Chart builders keep plain English text, so the same builders serve
 * both languages.
 */
export function localise<T>(value: T, tr: Tr, key = ""): T {
  if (typeof value === "string") {
    return (HOVER_KEYS.has(key) ? hoverText(value, tr) : tr(value)) as T;
  }
  if (typeof value === "function" && HOVER_KEYS.has(key)) {
    const run = value as (...args: unknown[]) => unknown;
    return ((...args: unknown[]) => {
      const out = run(...args);
      return typeof out === "string" ? hoverText(out, tr) : out;
    }) as T;
  }
  if (Array.isArray(value)) return value.map((item: unknown) => localise(item, tr)) as T;
  if (
    typeof value === "object" &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value).map(([k, item]) => [k, localise(item, tr, k)]),
    ) as T;
  }
  return value;
}
