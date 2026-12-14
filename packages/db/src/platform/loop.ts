import { DomainError, retireUnit as retireEvent } from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import { audit, authorize, first, must, requireLedgerAccess, type Actor } from "./context.js";
import {
  issueUnit,
  proposeUnit,
  recordConsent,
  registerProject,
  setState,
  tellOwner,
  unitByCode,
  verifyUnit,
} from "./credits.js";
import { recordFieldCheck } from "./fieldwork.js";
import { appendEvent, unitStates, withLedger } from "./ledger.js";
import { expireHaggles, type Currency } from "./haggle.js";
import { notifyRole, notifyUser } from "./notify.js";

// The selling loop in plain steps: the landowner submits a plot, an auditor checks it, the
// registry issues it, a buyer pays, the landowner confirms the money arrived, and the plot is
// sold. Every step reuses the same rules and ledger as the detailed workspaces.

export interface SubmitInput {
  readonly plotCode: string;
  /** Asking price for the whole unit, in taka. */
  readonly priceBdt: number;
  /** Who shares the benefit, as fractions of one. Empty means the landowner keeps all of it. */
  readonly shares: readonly { readonly recipient: string; readonly share: number }[];
  /** Tonnes of CO2e the plot's carbon works out to (prototype basis). */
  readonly prototypeTonnes: number;
}

/** One step for a landowner: the plot, its consent and its unit, in a single action. */
export async function submitPlot(
  db: Db,
  actor: Actor,
  input: SubmitInput,
): Promise<{ code: string; validated: boolean }> {
  authorize(actor, "unit.propose");
  if (!(Number.isFinite(input.priceBdt) && input.priceBdt > 0))
    throw new DomainError("INVALID_INPUT", "Write the price you ask, in taka.");
  if (!(Number.isFinite(input.prototypeTonnes) && input.prototypeTonnes > 0))
    throw new DomainError("INVALID_INPUT", "This plot has no carbon figure to offer yet.");
  const plotCode = input.plotCode.trim();
  const existing = await first<{ code: string }>(
    db,
    `SELECT pr.code FROM project pr
       JOIN project_plot pp ON pp.project_id = pr.id
       JOIN plot p ON p.id = pp.plot_id
      WHERE p.code = $1 AND pr.owner_id::text = $2 AND pr.ledger = $3`,
    [plotCode, actor.id, actor.isTest ? "sandbox" : "main"],
  );
  const projectCode =
    existing?.code ??
    (await registerProject(db, actor, { name: `Plot ${plotCode}`, plotCodes: [plotCode] })).code;
  await recordConsent(db, actor, {
    projectCode,
    plotCode,
    partyName: actor.name,
    partyRole: "owner",
    status: "granted",
    evidenceRef: "Agreed by the landowner on the platform",
    documentText: "",
    allocations: input.shares.length > 0 ? input.shares : [{ recipient: actor.name, share: 1 }],
  });
  const unit = await proposeUnit(db, actor, {
    projectCode,
    plotCode,
    prototypeTonnes: input.prototypeTonnes,
  });
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO unit_listing (unit_id, price_bdt)
       SELECT id, $2 FROM credit_unit WHERE code = $1
       ON CONFLICT (unit_id) DO UPDATE SET price_bdt = EXCLUDED.price_bdt`,
      [unit.code, input.priceBdt],
    );
    if (unit.ledger === "main")
      await notifyRole(
        tx,
        "admin",
        {
          kind: "loop.submitted",
          params: { code: unit.code, plot: plotCode },
          link: "/dashboard/admin",
        },
        actor.id,
      );
  });
  return { code: unit.code, validated: unit.validated };
}

export interface ApproveInput {
  readonly unitCode: string;
  /** The auditor's own measurement of the plot, as the stand structure index. */
  readonly measured: number;
  readonly method: string;
  readonly measuredOn: string;
  readonly notes: string;
}

/** One step for an auditor: record the plot check and approve the unit together. */
export async function approveUnit(db: Db, actor: Actor, input: ApproveInput): Promise<void> {
  authorize(actor, "unit.verify");
  const unit = await unitByCode(db, input.unitCode);
  const check = await recordFieldCheck(db, actor, {
    plotCode: unit.plot_code,
    value: input.measured,
    method: input.method,
    measuredOn: input.measuredOn,
    notes: input.notes,
    trees: [],
  });
  await verifyUnit(db, actor, { unitCode: input.unitCode, fieldCheckId: check.id });
}

/** One step for the registry: issue an approved unit. Same rules as the detailed form. */
export async function issueForSale(db: Db, actor: Actor, unitCode: string): Promise<void> {
  await issueUnit(db, actor, unitCode);
}

export interface PurchaseInput {
  readonly unitCode: string;
  /** Where the buyer paid from and the transaction number, so the landowner can find it. */
  readonly reference: string;
}

/**
 * The buyer says the agreed price was paid. The amount and currency are the ones agreed in the
 * price talk; the unit stays held for the buyer until the landowner answers.
 */
export async function claimPurchase(
  db: Db,
  actor: Actor,
  input: PurchaseInput,
): Promise<{ saleId: string }> {
  const role = authorize(actor, "unit.buy");
  if (input.reference.trim() === "")
    throw new DomainError("INVALID_INPUT", "Write the payment number or where you sent the money.");
  await expireHaggles(db);
  return db.transaction(async (tx) => {
    const unit = await unitByCode(tx, input.unitCode);
    requireLedgerAccess(actor, unit.ledger);
    if (unit.state !== "issued")
      throw new DomainError("INVALID_TRANSITION", "This unit is not for sale right now.");
    const talk = await first<{
      id: string;
      amount: string;
      currency: Currency;
      country: string;
    }>(
      tx,
      `SELECT id::text AS id, agreed_price::text AS amount, currency, country FROM haggle
        WHERE unit_id::text = $1 AND buyer_id::text = $2 AND status = 'agreed' FOR UPDATE`,
      [unit.id, actor.id],
    );
    if (talk === undefined)
      throw new DomainError(
        "INVALID_TRANSITION",
        "Agree a price first. Take the asking price or make an offer.",
      );
    const row = await first<{ id: string }>(
      tx,
      `INSERT INTO sale (unit_id, buyer_id, amount, currency, reference, country, status)
       VALUES ($1, $2, $3, $4, $5, $6, 'claimed') RETURNING id::text AS id`,
      [
        unit.id,
        actor.id,
        talk.amount,
        talk.currency,
        input.reference.trim().slice(0, 200),
        talk.country,
      ],
    );
    const saleId = row?.id ?? "";
    await tx.query(
      "UPDATE haggle SET status = 'paid', expires_at = NULL, updated_at = now() WHERE id::text = $1",
      [talk.id],
    );
    await tx.query(
      "INSERT INTO haggle_event (haggle_id, actor_id, kind, amount, currency) VALUES ($1, $2, 'paid', $3, $4)",
      [talk.id, actor.id, talk.amount, talk.currency],
    );
    await audit(
      tx,
      actor,
      role,
      "sale.claimed",
      { type: "unit", id: unit.code },
      { saleId, amount: Number(talk.amount), currency: talk.currency },
    );
    await tellOwner(
      tx,
      unit,
      {
        kind: "sale.paid",
        params: {
          code: unit.code,
          buyer: actor.name,
          price: talk.amount,
          currency: talk.currency,
        },
        link: "/dashboard/landowner",
      },
      actor.id,
    );
    return { saleId };
  });
}

/**
 * The landowner answers a purchase. If the money arrived the unit is sold: it is retired to the
 * buyer in the ledger. If not, the purchase is declined and the unit is free again.
 */
export async function decideSale(
  db: Db,
  actor: Actor,
  input: { readonly saleId: string; readonly received: boolean },
): Promise<void> {
  const role = authorize(actor, "sale.confirm");
  await db.transaction(async (tx) => {
    const sale = await must<{
      id: string;
      unit_code: string;
      buyer_id: string;
      buyer: string;
      owner_id: string;
      status: string;
    }>(
      tx,
      `SELECT s.id::text AS id, c.code AS unit_code, s.buyer_id::text AS buyer_id, b.name AS buyer,
              pr.owner_id::text AS owner_id, s.status
         FROM sale s JOIN credit_unit c ON c.id = s.unit_id
         JOIN project pr ON pr.id = c.project_id
         JOIN app_user b ON b.id = s.buyer_id
        WHERE s.id::text = $1`,
      [input.saleId],
      "No such purchase.",
    );
    if (sale.owner_id !== actor.id)
      throw new DomainError("FORBIDDEN", "Only the owner of this land can answer.");
    if (sale.status !== "claimed")
      throw new DomainError("INVALID_TRANSITION", "This purchase was already answered.");
    const unit = await unitByCode(tx, sale.unit_code);
    requireLedgerAccess(actor, unit.ledger);
    if (input.received) {
      await withLedger(tx, unit.ledger, async () => {
        const event = retireEvent(await unitStates(tx, unit.ledger), unit.code, sale.buyer);
        await appendEvent(tx, unit.ledger, unit.id, event);
        await setState(tx, unit.id, "retired", { beneficiary: sale.buyer });
      });
    }
    await tx.query(
      "UPDATE sale SET status = $2, decided_at = now(), decided_by = $3 WHERE id::text = $1",
      [sale.id, input.received ? "confirmed" : "declined", actor.id],
    );
    await tx.query(
      `UPDATE haggle SET status = $2, ended_reason = $3, updated_at = now()
        WHERE unit_id::text = $1 AND status = 'paid'`,
      [unit.id, input.received ? "sold" : "ended", input.received ? null : "payment_not_received"],
    );
    await audit(
      tx,
      actor,
      role,
      input.received ? "sale.confirmed" : "sale.declined",
      { type: "unit", id: unit.code },
      { saleId: sale.id },
    );
    if (unit.ledger === "main") {
      await notifyUser(
        tx,
        sale.buyer_id,
        {
          kind: input.received ? "sale.confirmed" : "sale.declined",
          params: { code: unit.code },
          link: "/dashboard/buyer",
        },
        actor.id,
      );
      if (input.received)
        await notifyRole(
          tx,
          "admin",
          {
            kind: "sale.confirmed",
            params: { code: unit.code, buyer: sale.buyer },
            link: "/dashboard/admin",
          },
          actor.id,
        );
    }
  });
}

// ---------- Reading back ----------

export type StepKey = "submitted" | "approved" | "issued" | "paid" | "sold";

export interface JourneyStep {
  readonly key: StepKey;
  readonly done: boolean;
  readonly at: string | null;
  readonly by: string | null;
}

export interface UnitJourney {
  readonly code: string;
  readonly plotCode: string;
  readonly site: string;
  readonly state: string;
  readonly quantity: number;
  readonly unit: "tCO2e" | "index";
  readonly prototype: boolean;
  readonly priceBdt: number | null;
  readonly owner: string | null;
  readonly ownerId: string | null;
  readonly steps: readonly JourneyStep[];
  readonly sale: {
    readonly id: string;
    readonly buyer: string;
    readonly buyerId: string;
    readonly amount: number;
    readonly currency: Currency;
    readonly reference: string;
    readonly country: string;
    readonly status: string;
  } | null;
}

const iso = (v: unknown): string | null =>
  v === null || v === undefined ? null : new Date(v as string | Date).toISOString();

/** Every unit on the main ledger with who did each step and when. For the administrator. */
export async function journeys(q: Queryable): Promise<UnitJourney[]> {
  const units = await q.query<{
    id: string;
    code: string;
    plot_code: string;
    site: string;
    state: string;
    quantity: number;
    unit: "tCO2e" | "index";
    prototype: boolean;
    price: string | null;
    owner: string | null;
    owner_id: string | null;
    created_at: unknown;
    proposer: string | null;
    verifier: string | null;
    issuer: string | null;
  }>(
    `SELECT c.id::text AS id, c.code, p.code AS plot_code, s.name AS site, c.state::text AS state,
            c.quantity, c.unit, c.prototype, l.price_bdt::text AS price, o.name AS owner, pr.owner_id::text AS owner_id,
            c.created_at, pu.name AS proposer, vu.name AS verifier, iu.name AS issuer
       FROM credit_unit c
       JOIN plot p ON p.id = c.plot_id JOIN site s ON s.id = p.site_id
       LEFT JOIN unit_listing l ON l.unit_id = c.id
       LEFT JOIN project pr ON pr.id = c.project_id
       LEFT JOIN app_user o ON o.id = pr.owner_id
       LEFT JOIN app_user pu ON pu.id = c.proposed_by
       LEFT JOIN app_user vu ON vu.id = c.verified_by
       LEFT JOIN app_user iu ON iu.id = c.issued_by
      WHERE c.ledger = 'main' ORDER BY c.id DESC`,
  );
  const events = await q.query<{ unit_id: string; type: string; at: unknown }>(
    "SELECT unit_id::text AS unit_id, payload->>'type' AS type, at FROM ledger_entry WHERE ledger = 'main'",
  );
  const sales = await q.query<{
    id: string;
    unit_id: string;
    buyer: string;
    buyer_id: string;
    amount: string;
    currency: Currency;
    reference: string;
    country: string;
    status: string;
    created_at: unknown;
    decided_at: unknown;
  }>(
    `SELECT s.id::text AS id, s.unit_id::text AS unit_id, b.name AS buyer, s.buyer_id::text AS buyer_id, s.amount::text AS amount,
            s.currency, s.reference, s.country, s.status, s.created_at, s.decided_at
       FROM sale s JOIN app_user b ON b.id = s.buyer_id ORDER BY s.id DESC`,
  );
  return units.rows.map((u) => {
    const at = (type: string): string | null =>
      iso(events.rows.find((e) => e.unit_id === u.id && e.type === type)?.at);
    const sale = sales.rows.find((s) => s.unit_id === u.id && s.status !== "declined") ?? null;
    const steps: JourneyStep[] = [
      { key: "submitted", done: true, at: iso(u.created_at), by: u.proposer ?? u.owner },
      {
        key: "approved",
        done: at("unit.verified") !== null,
        at: at("unit.verified"),
        by: u.verifier,
      },
      { key: "issued", done: at("unit.issued") !== null, at: at("unit.issued"), by: u.issuer },
      { key: "paid", done: sale !== null, at: iso(sale?.created_at), by: sale?.buyer ?? null },
      {
        key: "sold",
        done: sale?.status === "confirmed",
        at: sale?.status === "confirmed" ? iso(sale.decided_at) : null,
        by: sale?.status === "confirmed" ? u.owner : null,
      },
    ];
    return {
      code: u.code,
      plotCode: u.plot_code,
      site: u.site,
      state: u.state,
      quantity: u.quantity,
      unit: u.unit,
      prototype: u.prototype,
      priceBdt: u.price === null ? null : Number(u.price),
      owner: u.owner,
      ownerId: u.owner_id,
      steps,
      sale:
        sale === null
          ? null
          : {
              id: sale.id,
              buyer: sale.buyer,
              buyerId: sale.buyer_id,
              amount: Number(sale.amount),
              currency: sale.currency,
              reference: sale.reference,
              country: sale.country,
              status: sale.status,
            },
    };
  });
}

export interface ForSale {
  readonly code: string;
  readonly plotCode: string;
  readonly site: string;
  readonly quantity: number;
  readonly prototype: boolean;
  readonly priceBdt: number | null;
}

/** Units a buyer may buy now: issued, and nobody is already buying them. */
export async function unitsForSale(q: Queryable): Promise<ForSale[]> {
  const rows = await q.query<{
    code: string;
    plot_code: string;
    site: string;
    quantity: number;
    prototype: boolean;
    price: string | null;
  }>(
    `SELECT c.code, p.code AS plot_code, s.name AS site, c.quantity, c.prototype, l.price_bdt::text AS price
       FROM credit_unit c JOIN plot p ON p.id = c.plot_id JOIN site s ON s.id = p.site_id
       LEFT JOIN unit_listing l ON l.unit_id = c.id
      WHERE c.ledger = 'main' AND c.state = 'issued'
        AND NOT EXISTS (SELECT 1 FROM sale x WHERE x.unit_id = c.id AND x.status IN ('claimed', 'confirmed'))
        AND NOT EXISTS (SELECT 1 FROM haggle h WHERE h.unit_id = c.id AND h.status IN ('open', 'agreed', 'paid', 'sold'))
      ORDER BY c.id`,
  );
  return rows.rows.map((r) => ({
    code: r.code,
    plotCode: r.plot_code,
    site: r.site,
    quantity: r.quantity,
    prototype: r.prototype,
    priceBdt: r.price === null ? null : Number(r.price),
  }));
}

/** Plots whose unit is sold, so the public pages can mark them. */
export async function soldPlotCodes(q: Queryable): Promise<string[]> {
  return (await soldPlotParties(q)).map((r) => r.code);
}

export interface SoldPlot {
  readonly code: string;
  readonly ownerId: string | null;
  readonly buyerId: string | null;
}

/** Sold plots with the landowner and the buyer, so a page can speak to each of them. */
export async function soldPlotParties(q: Queryable): Promise<SoldPlot[]> {
  const rows = await q.query<{ code: string; owner_id: string | null; buyer_id: string | null }>(
    `SELECT p.code, pr.owner_id::text AS owner_id,
            (SELECT s.buyer_id::text FROM sale s
              WHERE s.unit_id = c.id AND s.status = 'confirmed' ORDER BY s.id DESC LIMIT 1) AS buyer_id
       FROM credit_unit c JOIN plot p ON p.id = c.plot_id
       LEFT JOIN project pr ON pr.id = c.project_id
      WHERE c.ledger = 'main' AND c.state = 'retired'`,
  );
  return rows.rows.map((r) => ({ code: r.code, ownerId: r.owner_id, buyerId: r.buyer_id }));
}

/** Plots that already have a unit that is not rejected, so they cannot be submitted again. */
export async function takenPlotCodes(q: Queryable): Promise<string[]> {
  const rows = await q.query<{ code: string }>(
    `SELECT p.code FROM credit_unit c JOIN plot p ON p.id = c.plot_id
      WHERE c.state <> 'rejected' AND c.ledger = 'main'`,
  );
  return rows.rows.map((r) => r.code);
}

export interface ResetCounts {
  readonly units: number;
  readonly entries: number;
  readonly notices: number;
}

/**
 * Starts the demonstration again: removes every project, unit, ledger entry, consent, field
 * check, sale, notice and audit entry. Accounts, roles, passwords, profiles and the published
 * survey data stay. Writes one audit entry saying it happened.
 */
export async function resetDemoData(db: Db, actor: Actor, phrase: string): Promise<ResetCounts> {
  const role = authorize(actor, "data.purge");
  if (phrase.trim() !== "RESET")
    throw new DomainError("INVALID_INPUT", "Type the word RESET to confirm.");
  return db.transaction(async (tx) => {
    const count = async (sql: string): Promise<number> =>
      (await tx.query<{ n: number }>(sql)).rows[0]?.n ?? 0;
    const counts: ResetCounts = {
      units: await count("SELECT count(*)::int AS n FROM credit_unit"),
      entries: await count("SELECT count(*)::int AS n FROM ledger_entry"),
      notices: await count("SELECT count(*)::int AS n FROM notification"),
    };
    await tx.query("SELECT set_config('carbon_iq.reset', 'on', true)");
    await tx.exec(`
      DELETE FROM haggle_event;
      DELETE FROM haggle;
      DELETE FROM sale;
      DELETE FROM unit_listing;
      DELETE FROM notification;
      DELETE FROM ledger_entry;
      DELETE FROM ledger_batch;
      DELETE FROM validation_report;
      DELETE FROM authorization_record;
      DELETE FROM field_check;
      DELETE FROM recalibration;
      DELETE FROM credit_unit;
      DELETE FROM benefit_allocation;
      DELETE FROM consent;
      DELETE FROM project_plot;
      DELETE FROM project;
      DELETE FROM audit_log;
    `);
    await tx.query("SELECT set_config('carbon_iq.reset', 'off', true)");
    await audit(tx, actor, role, "data.demo_reset", { type: "system", id: "demo" }, { ...counts });
    return counts;
  });
}
