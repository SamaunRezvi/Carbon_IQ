import { DomainError } from "./errors.js";
import { sha256Hex } from "./hash.js";

export interface MerkleStep {
  readonly sibling: string;
  readonly side: "left" | "right";
}

// Leaves and inner nodes are hashed with different prefixes so one cannot pass for the other.
const leafHash = (leaf: string): string => sha256Hex(`L${leaf}`);
const nodeHash = (left: string, right: string): string => sha256Hex(`N${left}${right}`);

function nextLevel(level: readonly string[]): string[] {
  return level.reduce<string[]>((parents, node, i) => {
    if (i % 2 === 0) {
      const right = level[i + 1];
      // An unpaired node moves up unchanged. It is never duplicated.
      parents.push(right === undefined ? node : nodeHash(node, right));
    }
    return parents;
  }, []);
}

export function merkleRoot(leaves: readonly string[]): string {
  let level = leaves.map(leafHash);
  while (level.length > 1) level = nextLevel(level);
  return level[0] ?? sha256Hex("");
}

export function merkleProof(leaves: readonly string[], index: number): MerkleStep[] {
  if (!Number.isInteger(index) || index < 0 || index >= leaves.length) {
    throw new DomainError("INVALID_INPUT", "Leaf index is outside the batch.");
  }
  const proof: MerkleStep[] = [];
  let level = leaves.map(leafHash);
  let position = index;
  while (level.length > 1) {
    const siblingPosition = position % 2 === 0 ? position + 1 : position - 1;
    const sibling = level[siblingPosition];
    if (sibling !== undefined) {
      proof.push({ sibling, side: position % 2 === 0 ? "right" : "left" });
    }
    level = nextLevel(level);
    position = Math.floor(position / 2);
  }
  return proof;
}

export function verifyMerkleProof(
  leaf: string,
  proof: readonly MerkleStep[],
  root: string,
): boolean {
  let current = leafHash(leaf);
  for (const step of proof) {
    current =
      step.side === "left" ? nodeHash(step.sibling, current) : nodeHash(current, step.sibling);
  }
  return current === root;
}
