import {
  DomainError,
  GENESIS_HASH,
  GRANTS,
  entryHash,
  requirePermission,
  verifyChain,
  type ChainVerification,
  type Json,
  type JsonObject,
  type LedgerEntry,
  type Permission,
  type Role,
} from "@carbon-iq/core";
import type { Queryable } from "../db.js";

export type LedgerKind = "main" | "sandbox";

/** Whoever is acting. Comes from the session; never from the request body. */
export interface Actor {
  readonly id: string;
  readonly name: string;
  readonly roles: readonly Role[];
  /** Test identities exist only while the test role switch is on. */
  readonly isTest: boolean;
}

/** Throws FORBIDDEN unless the actor holds the permission. Returns the role that grants it. */
export function authorize(actor: Actor, permission: Permission): Role {
  requirePermission(actor.roles, permission);
  const role = actor.roles.find((r) => GRANTS[r].includes(permission));
  if (role === undefined) throw new DomainError("FORBIDDEN", "No role grants this.");
  return role;
}

/** Test identities may only ever write to the sandbox. */
export function requireLedgerAccess(actor: Actor, ledger: LedgerKind): void {
  if (actor.isTest && ledger === "main") {
    throw new DomainError("FORBIDDEN", "A test identity cannot change the main ledger.");
  }
}

export const ledgerFor = (actor: Actor): LedgerKind => (actor.isTest ? "sandbox" : "main");

export async function first<T>(
  q: Queryable,
  sql: string,
  params: readonly unknown[] = [],
): Promise<T | undefined> {
  return (await q.query<T>(sql, params)).rows[0];
}

export async function must<T>(
  q: Queryable,
  sql: string,
  params: readonly unknown[],
  missing: string,
): Promise<T> {
  const row = await first<T>(q, sql, params);
  if (row === undefined) throw new DomainError("INVALID_INPUT", missing);
  return row;
}

// Fixed keys for transaction-scoped advisory locks, one per chain.
const LOCKS = { audit: 726_002, main: 726_003, sandbox: 726_004 } as const;

export async function lock(q: Queryable, key: keyof typeof LOCKS): Promise<void> {
  await q.query("SELECT pg_advisory_xact_lock($1)", [LOCKS[key]]);
}

const iso = (value: unknown): string =>
  value instanceof Date ? value.toISOString() : new Date(String(value)).toISOString();

/**
 * Appends to the audit log inside the caller's transaction. The log is hash-chained the same
 * way as the ledger, so a later edit to any entry breaks verification.
 */
export async function audit(
  tx: Queryable,
  actor: Actor | null,
  role: Role | null,
  action: string,
  target: { readonly type: string; readonly id: string },
  detail: JsonObject = {},
): Promise<void> {
  await lock(tx, "audit");
  const last = await first<{ seq: string; hash: string }>(
    tx,
    "SELECT seq::text AS seq, hash FROM audit_log ORDER BY audit_log.seq DESC LIMIT 1",
  );
  const seq = last === undefined ? 0 : Number(last.seq) + 1;
  const prevHash = last?.hash ?? GENESIS_HASH;
  const at = new Date().toISOString();
  const payload = auditPayload({
    at,
    actorId: actor?.id ?? null,
    actorRole: role,
    action,
    targetType: target.type,
    targetId: target.id,
    detail,
  });
  await tx.query(
    `INSERT INTO audit_log (seq, at, actor_id, actor_role, action, target_type, target_id, detail, prev_hash, hash)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
    [
      seq,
      at,
      actor?.id ?? null,
      role,
      action,
      target.type,
      target.id,
      JSON.stringify(detail),
      prevHash,
      entryHash(seq, payload, prevHash),
    ],
  );
}

interface AuditFields {
  readonly at: string;
  readonly actorId: string | null;
  readonly actorRole: string | null;
  readonly action: string;
  readonly targetType: string;
  readonly targetId: string;
  readonly detail: Json;
}

const auditPayload = (f: AuditFields): JsonObject => ({ ...f });

export interface AuditRow {
  readonly seq: number;
  readonly at: string;
  readonly actorName: string | null;
  readonly actorRole: string | null;
  readonly action: string;
  readonly targetType: string;
  readonly targetId: string;
  readonly detail: JsonObject;
}

/** Recomputes the audit chain from the stored rows. */
export async function verifyAudit(q: Queryable): Promise<ChainVerification & { entries: number }> {
  const rows = (
    await q.query<{
      seq: string;
      at: Date;
      actor_id: string | null;
      actor_role: string | null;
      action: string;
      target_type: string;
      target_id: string;
      detail: Json;
      prev_hash: string;
      hash: string;
    }>(
      "SELECT seq::text AS seq, at, actor_id, actor_role, action, target_type, target_id, detail, prev_hash, hash FROM audit_log ORDER BY audit_log.seq",
    )
  ).rows;
  const chain: LedgerEntry[] = rows.map((r) => ({
    index: Number(r.seq),
    prevHash: r.prev_hash,
    hash: r.hash,
    payload: auditPayload({
      at: iso(r.at),
      actorId: r.actor_id,
      actorRole: r.actor_role,
      action: r.action,
      targetType: r.target_type,
      targetId: r.target_id,
      detail: r.detail,
    }),
  }));
  return { ...verifyChain(chain), entries: chain.length };
}

export async function recentAudit(q: Queryable, limit = 50): Promise<AuditRow[]> {
  const rows = (
    await q.query<{
      seq: string;
      at: Date;
      name: string | null;
      actor_role: string | null;
      action: string;
      target_type: string;
      target_id: string;
      detail: JsonObject;
    }>(
      `SELECT a.seq::text AS seq, a.at, u.name, a.actor_role, a.action, a.target_type, a.target_id, a.detail
         FROM audit_log a LEFT JOIN app_user u ON u.id = a.actor_id
        ORDER BY a.seq DESC LIMIT $1`,
      [limit],
    )
  ).rows;
  return rows.map((r) => ({
    seq: Number(r.seq),
    at: iso(r.at),
    actorName: r.name,
    actorRole: r.actor_role,
    action: r.action,
    targetType: r.target_type,
    targetId: r.target_id,
    detail: r.detail,
  }));
}

export { iso };
