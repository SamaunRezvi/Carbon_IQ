import { canonicalize, type Json } from "./canonical.js";
import { sha256Hex } from "./hash.js";

export const GENESIS_HASH = "0".repeat(64);

export interface LedgerEntry {
  readonly index: number;
  readonly payload: Json;
  readonly prevHash: string;
  readonly hash: string;
}

export type ChainVerification =
  | { readonly valid: true }
  | {
      readonly valid: false;
      readonly index: number;
      readonly reason: "index" | "prev_hash" | "hash";
    };

export function entryHash(index: number, payload: Json, prevHash: string): string {
  return sha256Hex(canonicalize({ index, payload, prevHash }));
}

/** Builds the next entry for a chain. The caller stores it; this function does no I/O. */
export function appendEntry(chain: readonly LedgerEntry[], payload: Json): LedgerEntry {
  const last = chain.at(-1);
  const index = last ? last.index + 1 : 0;
  const prevHash = last ? last.hash : GENESIS_HASH;
  return { index, payload, prevHash, hash: entryHash(index, payload, prevHash) };
}

/** Recomputes every link and reports the first entry that does not hold. */
export function verifyChain(chain: readonly LedgerEntry[]): ChainVerification {
  let prevHash = GENESIS_HASH;
  for (const [position, entry] of chain.entries()) {
    if (entry.index !== position) return { valid: false, index: position, reason: "index" };
    if (entry.prevHash !== prevHash) return { valid: false, index: position, reason: "prev_hash" };
    if (entry.hash !== entryHash(entry.index, entry.payload, entry.prevHash)) {
      return { valid: false, index: position, reason: "hash" };
    }
    prevHash = entry.hash;
  }
  return { valid: true };
}
