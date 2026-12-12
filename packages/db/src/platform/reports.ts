import type { JsonObject, UnitStatus } from "@carbon-iq/core";
import type { Queryable } from "../db.js";
import { first, iso, type LedgerKind } from "./context.js";
import { checkLedger, readChain, type LedgerCheck } from "./ledger.js";

export interface PlatformStats {
  readonly units: Readonly<Record<LedgerKind, Readonly<Partial<Record<UnitStatus, number>>>>>;
  readonly issuedQuantity: Readonly<Record<LedgerKind, number>>;
  readonly projects: Readonly<Record<LedgerKind, number>>;
  readonly consent: readonly { readonly status: string; readonly count: number }[];
  readonly benefitShares: readonly number[];
  readonly devices: number;
  readonly messagesLastDay: number;
  readonly openAlerts: number;
  readonly openCritical: number;
  readonly fieldChecks: number;
  readonly lastRecalibration: string | null;
  readonly auditEntries: number;
  readonly updatedAt: string;
}

export async function platformStats(q: Queryable): Promise<PlatformStats> {
  const units: Record<LedgerKind, Partial<Record<UnitStatus, number>>> = { main: {}, sandbox: {} };
  for (const r of (
    await q.query<{ ledger: LedgerKind; state: UnitStatus; n: number }>(
      "SELECT ledger, state::text AS state, count(*)::int AS n FROM credit_unit GROUP BY ledger, state",
    )
  ).rows) {
    units[r.ledger][r.state] = r.n;
  }
  const issuedQuantity: Record<LedgerKind, number> = { main: 0, sandbox: 0 };
  for (const r of (
    await q.query<{ ledger: LedgerKind; total: number }>(
      `SELECT ledger, coalesce(sum(quantity), 0)::float AS total FROM credit_unit
        WHERE state IN ('issued', 'authorized', 'retired') AND unit = 'tCO2e' GROUP BY ledger`,
    )
  ).rows) {
    issuedQuantity[r.ledger] = r.total;
  }
  const projects: Record<LedgerKind, number> = { main: 0, sandbox: 0 };
  for (const r of (
    await q.query<{ ledger: LedgerKind; n: number }>(
      "SELECT ledger, count(*)::int AS n FROM project GROUP BY ledger",
    )
  ).rows) {
    projects[r.ledger] = r.n;
  }
  const consent = (
    await q.query<{ status: string; count: number }>(
      "SELECT status::text AS status, count(*)::int AS count FROM consent GROUP BY status ORDER BY status",
    )
  ).rows;
  const benefitShares = (
    await q.query<{ s: number }>("SELECT benefit_share AS s FROM consent WHERE status = 'granted'")
  ).rows.map((r) => r.s);
  const counts = await first<{
    devices: number;
    messages: number;
    open_alerts: number;
    open_critical: number;
    field_checks: number;
    audit: number;
    recal: Date | null;
  }>(
    q,
    `SELECT (SELECT count(*)::int FROM device WHERE retired_at IS NULL) AS devices,
            (SELECT count(*)::int FROM reading_message WHERE received_at > now() - interval '1 day') AS messages,
            (SELECT count(*)::int FROM alert WHERE acknowledged_at IS NULL) AS open_alerts,
            (SELECT count(*)::int FROM alert WHERE acknowledged_at IS NULL AND severity = 'critical') AS open_critical,
            (SELECT count(*)::int FROM field_check) AS field_checks,
            (SELECT count(*)::int FROM audit_log) AS audit,
            (SELECT max(created_at) FROM recalibration) AS recal`,
  );
  return {
    units,
    issuedQuantity,
    projects,
    consent,
    benefitShares,
    devices: counts?.devices ?? 0,
    messagesLastDay: counts?.messages ?? 0,
    openAlerts: counts?.open_alerts ?? 0,
    openCritical: counts?.open_critical ?? 0,
    fieldChecks: counts?.field_checks ?? 0,
    lastRecalibration: counts?.recal == null ? null : iso(counts.recal),
    auditEntries: counts?.audit ?? 0,
    updatedAt: new Date().toISOString(),
  };
}

/** Every credit state in the order a unit moves through them, rejected last. */
export const UNIT_STATES: readonly UnitStatus[] = [
  "proposed",
  "validated",
  "verified",
  "issued",
  "authorized",
  "retired",
  "rejected",
];

const CONSENT_STATES = ["pending", "granted", "withdrawn"] as const;

export interface LedgerOverview {
  readonly ledger: LedgerKind;
  readonly units: readonly { readonly state: UnitStatus; readonly count: number }[];
  /** Each plot with a unit on this ledger and the states its units are in, for filtering. */
  readonly plotStates: readonly { readonly plot: string; readonly state: UnitStatus }[];
  readonly issuedQuantity: number;
  readonly projects: number;
  readonly entriesByDay: readonly { readonly day: string; readonly count: number }[];
  /** What each day's entries were and which plots their units stand on, for drilling down. */
  readonly entryPlots: readonly {
    readonly day: string;
    readonly plot: string;
    readonly type: string;
    readonly count: number;
  }[];
  /** Consent records by plot, without the parties' names, for filtering by consent. */
  readonly plotConsent: readonly {
    readonly plot: string;
    readonly status: string;
    readonly share: number;
  }[];
  readonly check: LedgerCheck;
  readonly consent: readonly { readonly status: string; readonly count: number }[];
  readonly benefitShares: readonly number[];
  readonly fieldChecks: number;
  readonly lastRecalibration: string | null;
  readonly stations: {
    readonly devices: number;
    readonly messagesLastDay: number;
    readonly openAlerts: number;
    readonly openCritical: number;
    readonly lastMessage: string | null;
  };
  readonly updatedAt: string;
}

/**
 * One ledger seen from outside: what the public analytics page shows (FR-30 panels 1, 7 and 9).
 * States with no units are listed with zero so the chart keeps the same axis as units arrive.
 */
export async function ledgerOverview(q: Queryable, ledger: LedgerKind): Promise<LedgerOverview> {
  const counted = new Map<string, number>();
  for (const r of (
    await q.query<{ state: string; n: number }>(
      "SELECT state::text AS state, count(*)::int AS n FROM credit_unit WHERE ledger = $1 GROUP BY state",
      [ledger],
    )
  ).rows) {
    counted.set(r.state, r.n);
  }
  const plotStates = (
    await q.query<{ plot: string; state: UnitStatus }>(
      `SELECT DISTINCT p.code AS plot, u.state::text AS state
         FROM credit_unit u JOIN plot p ON p.id = u.plot_id
        WHERE u.ledger = $1 ORDER BY 1, 2`,
      [ledger],
    )
  ).rows;
  const entryPlots = (
    await q.query<{ day: string; plot: string; type: string; count: number }>(
      `SELECT to_char(date_trunc('day', e.at), 'YYYY-MM-DD') AS day, p.code AS plot,
              coalesce(e.payload->>'type', 'unknown') AS type, count(*)::int AS count
         FROM ledger_entry e
         JOIN credit_unit u ON u.id = e.unit_id
         JOIN plot p ON p.id = u.plot_id
        WHERE e.ledger = $1
        GROUP BY 1, 2, 3 ORDER BY 1, 2, 3`,
      [ledger],
    )
  ).rows;
  const plotConsent = (
    await q.query<{ plot: string; status: string; share: number }>(
      `SELECT p.code AS plot, c.status::text AS status, c.benefit_share AS share
         FROM consent c JOIN plot p ON p.id = c.plot_id
        WHERE c.ledger = $1 ORDER BY 1, 2, 3`,
      [ledger],
    )
  ).rows;
  const consentCounted = new Map<string, number>();
  for (const r of (
    await q.query<{ status: string; n: number }>(
      "SELECT status::text AS status, count(*)::int AS n FROM consent WHERE ledger = $1 GROUP BY status",
      [ledger],
    )
  ).rows) {
    consentCounted.set(r.status, r.n);
  }
  const benefitShares = (
    await q.query<{ s: number }>(
      "SELECT benefit_share AS s FROM consent WHERE ledger = $1 AND status = 'granted' ORDER BY benefit_share",
      [ledger],
    )
  ).rows.map((r) => r.s);
  const entriesByDay = (
    await q.query<{ day: string; n: number }>(
      `SELECT to_char(date_trunc('day', at), 'YYYY-MM-DD') AS day, count(*)::int AS n
         FROM ledger_entry WHERE ledger = $1 GROUP BY 1 ORDER BY 1`,
      [ledger],
    )
  ).rows.map((r) => ({ day: r.day, count: r.n }));
  const totals = await first<{
    issued: number;
    projects: number;
    field_checks: number;
    recal: Date | null;
    devices: number;
    messages: number;
    open_alerts: number;
    open_critical: number;
    last_message: Date | null;
  }>(
    q,
    `SELECT (SELECT coalesce(sum(quantity), 0)::float FROM credit_unit
               WHERE ledger = $1 AND state IN ('issued', 'authorized', 'retired') AND unit = 'tCO2e') AS issued,
            (SELECT count(*)::int FROM project WHERE ledger = $1) AS projects,
            (SELECT count(*)::int FROM field_check WHERE ledger = $1) AS field_checks,
            (SELECT max(created_at) FROM recalibration WHERE ledger = $1) AS recal,
            (SELECT count(*)::int FROM device WHERE retired_at IS NULL) AS devices,
            (SELECT count(*)::int FROM reading_message WHERE received_at > now() - interval '1 day') AS messages,
            (SELECT count(*)::int FROM alert WHERE acknowledged_at IS NULL) AS open_alerts,
            (SELECT count(*)::int FROM alert WHERE acknowledged_at IS NULL AND severity = 'critical') AS open_critical,
            (SELECT max(received_at) FROM reading_message) AS last_message`,
    [ledger],
  );
  return {
    ledger,
    units: UNIT_STATES.map((state) => ({ state, count: counted.get(state) ?? 0 })),
    plotStates,
    issuedQuantity: totals?.issued ?? 0,
    projects: totals?.projects ?? 0,
    entriesByDay,
    entryPlots,
    plotConsent,
    check: await checkLedger(q, ledger),
    consent: CONSENT_STATES.map((status) => ({ status, count: consentCounted.get(status) ?? 0 })),
    benefitShares,
    fieldChecks: totals?.field_checks ?? 0,
    lastRecalibration: totals?.recal == null ? null : iso(totals.recal),
    stations: {
      devices: totals?.devices ?? 0,
      messagesLastDay: totals?.messages ?? 0,
      openAlerts: totals?.open_alerts ?? 0,
      openCritical: totals?.open_critical ?? 0,
      lastMessage: totals?.last_message == null ? null : iso(totals.last_message),
    },
    updatedAt: new Date().toISOString(),
  };
}

export interface RegistryFile {
  readonly format: "c671-registry/1";
  readonly ledger: LedgerKind;
  readonly generatedAt: string;
  readonly check: LedgerCheck;
  readonly batches: readonly {
    readonly id: string;
    readonly root: string;
    readonly firstSeq: number | null;
    readonly lastSeq: number | null;
    readonly sealedAt: string;
  }[];
  readonly units: readonly JsonObject[];
  readonly entries: readonly JsonObject[];
}

/** Everything a registry needs to check this ledger on its own (FR-27). */
export async function registryFile(q: Queryable, ledger: LedgerKind): Promise<RegistryFile> {
  const check = await checkLedger(q, ledger);
  const batches = (
    await q.query<{
      id: string;
      merkle_root: string;
      first_seq: string | null;
      last_seq: string | null;
      created_at: Date;
    }>(
      "SELECT id::text AS id, merkle_root, first_seq::text AS first_seq, last_seq::text AS last_seq, created_at FROM ledger_batch WHERE ledger = $1 ORDER BY id",
      [ledger],
    )
  ).rows.map((b) => ({
    id: b.id,
    root: b.merkle_root,
    firstSeq: b.first_seq === null ? null : Number(b.first_seq),
    lastSeq: b.last_seq === null ? null : Number(b.last_seq),
    sealedAt: iso(b.created_at),
  }));
  const units = (
    await q.query<JsonObject>(
      `SELECT c.code, p.code AS "plot", s.name AS "site", c.state::text AS "state", c.quantity, c.unit,
              c.point, c.level, pr.code AS "project", c.beneficiary,
              a.letter_ref AS "authorizationLetter", a.acquiring_party AS "acquiringParty",
              a.corresponding_adjustment AS "correspondingAdjustment"
         FROM credit_unit c JOIN plot p ON p.id = c.plot_id JOIN site s ON s.id = p.site_id
         LEFT JOIN project pr ON pr.id = c.project_id LEFT JOIN authorization_record a ON a.unit_id = c.id
        WHERE c.ledger = $1 ORDER BY c.id`,
      [ledger],
    )
  ).rows;
  const entries = (await readChain(q, ledger)).map((e) => ({
    seq: e.index,
    at: e.at,
    unit: e.unitCode,
    payload: e.payload,
    prevHash: e.prevHash,
    hash: e.hash,
    batch: e.batchId,
  }));
  return {
    format: "c671-registry/1",
    ledger,
    generatedAt: new Date().toISOString(),
    check,
    batches,
    units,
    entries,
  };
}
