import { describe, expect, it } from "vitest";
import { DomainError } from "./errors.js";
import { merkleProof, merkleRoot, verifyMerkleProof } from "./merkle.js";

const leaves = (n: number): string[] => Array.from({ length: n }, (_, i) => `entry-${String(i)}`);

describe("merkle batch", () => {
  it.each([1, 2, 3, 4, 5, 8, 11])("proves every leaf in a batch of %i", (n) => {
    const batch = leaves(n);
    const root = merkleRoot(batch);
    for (const [i, leaf] of batch.entries()) {
      expect(verifyMerkleProof(leaf, merkleProof(batch, i), root)).toBe(true);
    }
  });

  it("rejects a leaf that is not in the batch", () => {
    const batch = leaves(5);
    const proof = merkleProof(batch, 2);
    expect(verifyMerkleProof("entry-other", proof, merkleRoot(batch))).toBe(false);
  });

  it("rejects a proof against the root of a changed batch", () => {
    const batch = leaves(6);
    const changed = [...batch.slice(0, 5), "entry-changed"];
    expect(verifyMerkleProof("entry-1", merkleProof(batch, 1), merkleRoot(changed))).toBe(false);
  });

  it("does not treat a duplicated last leaf as the same batch", () => {
    expect(merkleRoot(["a", "b", "c"])).not.toBe(merkleRoot(["a", "b", "c", "c"]));
  });

  it("refuses an index outside the batch", () => {
    expect(() => merkleProof(leaves(3), 3)).toThrow(DomainError);
    expect(() => merkleProof(leaves(3), -1)).toThrow(DomainError);
  });
});
