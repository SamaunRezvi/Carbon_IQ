export { canonicalize } from "./canonical.js";
export type { Json, JsonObject } from "./canonical.js";
export { DomainError } from "./errors.js";
export type { DomainErrorCode } from "./errors.js";
export { sha256Hex } from "./hash.js";
export { GENESIS_HASH, appendEntry, entryHash, verifyChain } from "./ledger.js";
export type { ChainVerification, LedgerEntry } from "./ledger.js";
export { merkleProof, merkleRoot, verifyMerkleProof } from "./merkle.js";
export type { MerkleStep } from "./merkle.js";
