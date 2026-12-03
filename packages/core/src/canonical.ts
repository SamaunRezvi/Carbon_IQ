import { DomainError } from "./errors.js";

export type Json = null | boolean | number | string | readonly Json[] | JsonObject;

// An interface is what lets this type refer to itself.
export interface JsonObject {
  readonly [key: string]: Json;
}

/**
 * Deterministic JSON text: object keys sorted, no whitespace, finite numbers only.
 * Two equal values always give the same text, which is what the ledger hashes.
 */
export function canonicalize(value: Json): string {
  if (value === null || typeof value === "boolean" || typeof value === "string") {
    return JSON.stringify(value);
  }
  if (typeof value === "number") {
    if (!Number.isFinite(value)) {
      throw new DomainError("INVALID_INPUT", "Numbers must be finite to be canonicalized.");
    }
    return JSON.stringify(Object.is(value, -0) ? 0 : value);
  }
  if (Array.isArray(value)) {
    return `[${(value as readonly Json[]).map(canonicalize).join(",")}]`;
  }
  const entries = Object.entries(value as JsonObject).sort(([a], [b]) =>
    a < b ? -1 : a > b ? 1 : 0,
  );
  return `{${entries.map(([k, v]) => `${JSON.stringify(k)}:${canonicalize(v)}`).join(",")}}`;
}
