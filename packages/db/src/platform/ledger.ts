import {
  GENESIS_HASH,
  entryHash,
  merkleProof,
  merkleRoot,
  parseUnitEvent,
  replay,
  verifyChain,
  type ChainVerification,
  type Json,
  type LedgerEntry,
  type MerkleStep,
  type UnitEvent,
  type UnitStates,
} from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import {
  audit,
  authorize,
  first,
  iso,
  lock,
  requireLedgerAccess,
  type Actor,
  type LedgerKind,
} from "./context.js";

interface EntryRow {
  seq: string;
  payload: Json;
  prev_hash: string;
  hash: string;
  at: Date;
  batch_id: string | null;
  unit_code: string;
}

export interface StoredEntry extends LedgerEntry {
  readonly at: string;
  readonly batchId: string | null;
  readonly unitCode: string;
}

export async function readChain(q: Queryable, ledger: LedgerKind): Promise<StoredEntry[]> {
  const rows = (
    await q.query<EntryRow>(
      `SELECT e.seq::text AS seq, e.payload, e.prev_hash, e.hash, e.at, e.batch_id::text AS batch_id,
              c.code AS unit_code
         FROM ledger_entry e JOIN credit_unit c ON c.id = e.unit_id
        WHERE e.ledger = $1 ORDER BY e.seq`,
      [ledger],
    )
  ).rows;
  return rows.map((r) => ({
    index: Number(r.seq),
    payload: r.payload,
    prevHash: r.prev_hash,
    hash: r.hash,
    at: iso(r.at),
    batchId: r.batch_id,
    unitCode: r.unit_code,
  }));
}

/** Every unit event on a ledger, in order. */
export async function readEvents(q: Queryable, ledger: LedgerKind): Promise<UnitEvent[]> {
  return (await readChain(q, ledger)).map((e) => parseUnitEvent(e.payload));
}

export async function unitStates(q: Queryable, ledger: LedgerKind): Promise<UnitStates> {
  return replay(await readEvents(q, ledger));
}

/**
 * Appends one event inside the caller's transaction. The caller must hold the ledger lock
 * (see `withLedger`) so two writers never race for the same sequence number.
 */
export async function appendEvent(
  tx: Queryable,
  ledger: LedgerKind,
  unitDbId: string,
  event: UnitEvent,
): Promise<StoredEntry> {
  const last = await first<{ seq: string; hash: string }>(
    tx,
    "SELECT seq::text AS seq, hash FROM ledger_entry WHERE ledger = $1 ORDER BY ledger_entry.seq DESC LIMIT 1",
    [ledger],
  );
  const index = last === undefined ? 0 : Number(last.seq) + 1;
  const prevHash = last?.hash ?? GENESIS_HASH;
  const payload = event as unknown as Json;
  const hash = entryHash(index, payload, prevHash);
  const at = new Date().toISOString();
  await tx.query(
    `INSERT INTO ledger_entry (unit_id, payload, prev_hash, hash, ledger, seq, at)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [unitDbId, JSON.stringify(payload), prevHash, hash, ledger, index, at],
  );
  return { index, payload, prevHash, hash, at, batchId: null, unitCode: event.unitId };
}

export async function withLedger<T>(
  tx: Queryable,
  ledger: LedgerKind,
  fn: () => Promise<T>,
): Promise<T> {
  await lock(tx, ledger);
  return fn();
}

export interface LedgerCheck {
  readonly ledger: LedgerKind;
  readonly entries: number;
  readonly verification: ChainVerification;
  readonly batches: number;
  readonly batchesValid: boolean;
  readonly checkedAt: string;
}

/** Recomputes the chain and every batch root from the stored entries (FR-15, FR-16). */
export async function checkLedger(q: Queryable, ledger: LedgerKind): Promise<LedgerCheck> {
  const chain = await readChain(q, ledger);
  const batches = (
    await q.query<{ id: string; merkle_root: string }>(
      "SELECT id::text AS id, merkle_root FROM ledger_batch WHERE ledger = $1 ORDER BY id",
      [ledger],
    )
  ).rows;
  const batchesValid = batches.every(
    (b) => merkleRoot(chain.filter((e) => e.batchId === b.id).map((e) => e.hash)) === b.merkle_root,
  );
  return {
    ledger,
    entries: chain.length,
    verification: verifyChain(chain),
    batches: batches.length,
    batchesValid,
    checkedAt: new Date().toISOString(),
  };
}

/** Groups every entry not yet in a batch under one Merkle root. Returns null when none wait. */
export async function sealBatch(
  tx: Queryable,
  ledger: LedgerKind,
): Promise<{ id: string; root: string; entries: number } | null> {
  await lock(tx, ledger);
  const open = (
    await tx.query<{ id: string; seq: string; hash: string }>(
      "SELECT id::text AS id, seq::text AS seq, hash FROM ledger_entry WHERE ledger = $1 AND batch_id IS NULL ORDER BY ledger_entry.seq",
      [ledger],
    )
  ).rows;
  if (open.length === 0) return null;
  const root = merkleRoot(open.map((e) => e.hash));
  const batch = await first<{ id: string }>(
    tx,
    "INSERT INTO ledger_batch (merkle_root, ledger, first_seq, last_seq) VALUES ($1, $2, $3, $4) RETURNING id::text AS id",
    [root, ledger, open[0]?.seq, open.at(-1)?.seq],
  );
  const id = batch?.id ?? "";
  await tx.query("UPDATE ledger_entry SET batch_id = $1 WHERE ledger = $2 AND batch_id IS NULL", [
    id,
    ledger,
  ]);
  return { id, root, entries: open.length };
}

export interface EntryProof {
  readonly hash: string;
  readonly batchId: string;
  readonly root: string;
  readonly proof: MerkleStep[];
}

/** A proof that one entry belongs to its batch, without revealing the other entries. */
export async function proveEntry(
  q: Queryable,
  ledger: LedgerKind,
  seq: number,
): Promise<EntryProof | null> {
  const chain = await readChain(q, ledger);
  const entry = chain.find((e) => e.index === seq);
  if (entry?.batchId == null) return null;
  const members = chain.filter((e) => e.batchId === entry.batchId);
  const batch = await first<{ merkle_root: string }>(
    q,
    "SELECT merkle_root FROM ledger_batch WHERE id::text = $1",
    [entry.batchId],
  );
  return {
    hash: entry.hash,
    batchId: entry.batchId,
    root: batch?.merkle_root ?? "",
    proof: merkleProof(
      members.map((e) => e.hash),
      members.findIndex((e) => e.index === seq),
    ),
  };
}

/** The registry closes the open entries into a batch, recorded in the audit log. */
export async function sealLedger(
  db: Db,
  actor: Actor,
  ledger: LedgerKind,
): Promise<{ id: string; root: string; entries: number } | null> {
  const role = authorize(actor, "unit.issue");
  requireLedgerAccess(actor, ledger);
  return db.transaction(async (tx) => {
    const batch = await sealBatch(tx, ledger);
    if (batch !== null) {
      await audit(
        tx,
        actor,
        role,
        "ledger.sealed",
        { type: "ledger_batch", id: batch.id },
        {
          ledger,
          root: batch.root,
          entries: batch.entries,
        },
      );
    }
    return batch;
  });
}
