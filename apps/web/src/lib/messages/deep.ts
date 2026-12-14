import type { Tr } from "./workspace";

/**
 * Translates every string inside a chart option or table that has a Bangla sentence, and leaves
 * the rest (numbers, functions, site names, colours) as they are. Chart builders keep plain
 * English text, so the same builders serve both languages.
 */
export function localise<T>(value: T, tr: Tr): T {
  if (typeof value === "string") return tr(value) as T;
  if (Array.isArray(value)) return value.map((item: unknown) => localise(item, tr)) as T;
  if (
    typeof value === "object" &&
    value !== null &&
    Object.getPrototypeOf(value) === Object.prototype
  ) {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, localise(item, tr)]),
    ) as T;
  }
  return value;
}
