import { describe, expect, it } from "vitest";
import { GENESIS_HASH, appendEntry, verifyChain, type LedgerEntry } from "./ledger.js";

function buildChain(length: number): LedgerEntry[] {
  const chain: LedgerEntry[] = [];
  for (let i = 0; i < length; i += 1) chain.push(appendEntry(chain, { n: i }));
  return chain;
}

function entryAt(chain: readonly LedgerEntry[], index: number): LedgerEntry {
  const entry = chain[index];
  if (!entry) throw new Error(`No entry at ${String(index)}`);
  return entry;
}

describe("ledger", () => {
  it("starts from the genesis hash and links each entry to the previous one", () => {
    const chain = buildChain(3);
    expect(chain[0]?.prevHash).toBe(GENESIS_HASH);
    expect(chain[1]?.prevHash).toBe(chain[0]?.hash);
    expect(chain[2]?.prevHash).toBe(chain[1]?.hash);
  });

  it("accepts an untouched chain, including an empty one", () => {
    expect(verifyChain([])).toEqual({ valid: true });
    expect(verifyChain(buildChain(5))).toEqual({ valid: true });
  });

  it("reports the position of an edited payload", () => {
    const chain = buildChain(4);
    chain[2] = { ...entryAt(chain, 2), payload: { n: 99 } };
    expect(verifyChain(chain)).toEqual({ valid: false, index: 2, reason: "hash" });
  });

  it("reports a removed entry", () => {
    const chain = buildChain(4);
    chain.splice(1, 1);
    expect(verifyChain(chain)).toMatchObject({ valid: false, index: 1 });
  });

  it("reports a broken link even when the entry hash was recomputed", () => {
    const chain = buildChain(3);
    const original = entryAt(chain, 1);
    const forged = appendEntry([{ ...original, hash: "f".repeat(64) }], { n: 1 });
    chain[1] = { ...forged, index: 1 };
    expect(verifyChain(chain)).toMatchObject({ valid: false, index: 1 });
  });
});
