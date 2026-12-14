import { DomainError } from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import { audit, authorize, first, must, requireLedgerAccess, type Actor } from "./context.js";
import { tellOwner, unitByCode } from "./credits.js";
import { notifyUser } from "./notify.js";

// Price talks. The landowner asked a price when submitting the plot. A buyer takes it as it is
// or offers their own; the landowner accepts, counters once, or refuses; the buyer answers the
// counter. A talk nobody answers in time ends by itself and the unit is open again.

/** How long a person has to answer before the talk ends. Short, so a demonstration can show it. */
export const HAGGLE_MINUTES = 5;

export type Currency = "BDT" | "USD";
export type HaggleStatus = "open" | "agreed" | "paid" | "sold" | "ended";

interface HaggleRow {
  id: string;
  unit_id: string;
  unit_code: string;
  buyer_id: string;
  buyer: string;
  owner_id: string | null;
  status: HaggleStatus;
  turn: "seller" | "buyer" | null;
  currency: Currency;
  buyer_price: string | null;
  seller_price: string | null;
  agreed_price: string | null;
  ended_reason: string | null;
  expires_at: unknown;
}

const SELECT = `SELECT h.id::text AS id, h.unit_id::text AS unit_id, c.code AS unit_code,
       h.buyer_id::text AS buyer_id, b.name AS buyer, pr.owner_id::text AS owner_id, h.status,
       h.turn, h.currency, h.buyer_price::text AS buyer_price, h.seller_price::text AS seller_price,
       h.agreed_price::text AS agreed_price, h.ended_reason, h.expires_at
  FROM haggle h JOIN credit_unit c ON c.id = h.unit_id JOIN app_user b ON b.id = h.buyer_id
  LEFT JOIN project pr ON pr.id = c.project_id`;

const money = (n: number): string => String(Math.round(n * 100) / 100);

const logEvent = async (
  tx: Queryable,
  haggleId: string,
  actorId: string | null,
  kind: string,
  amount: number | null,
  currency: string | null,
): Promise<void> => {
  await tx.query(
    "INSERT INTO haggle_event (haggle_id, actor_id, kind, amount, currency) VALUES ($1, $2, $3, $4, $5)",
    [haggleId, actorId, kind, amount, currency],
  );
};

function checkPrice(price: number, currency: string): void {
  if (!(Number.isFinite(price) && price > 0))
    throw new DomainError("INVALID_INPUT", "Write a price above zero.");
  if (currency !== "BDT" && currency !== "USD")
    throw new DomainError("INVALID_INPUT", "Choose taka or dollars.");
}

/** Ends every talk whose time ran out, and tells both people. Safe to call on every read. */
export async function expireHaggles(db: Db): Promise<number> {
  const late = await db.query<{ id: string }>(
    `SELECT id::text AS id FROM haggle
      WHERE status IN ('open', 'agreed') AND expires_at IS NOT NULL AND expires_at < now()`,
  );
  if (late.rows.length === 0) return 0;
  let ended = 0;
  for (const { id } of late.rows) {
    await db.transaction(async (tx) => {
      const h = await first<HaggleRow>(
        tx,
        `${SELECT} WHERE h.id::text = $1 AND h.status IN ('open', 'agreed') AND h.expires_at < now() FOR UPDATE OF h`,
        [id],
      );
      if (h === undefined) return;
      await tx.query(
        "UPDATE haggle SET status = 'ended', ended_reason = 'expired', turn = NULL, updated_at = now() WHERE id::text = $1",
        [h.id],
      );
      await logEvent(tx, h.id, null, "expired", null, null);
      const unit = await unitByCode(tx, h.unit_code);
      if (unit.ledger === "main") {
        const notice = {
          kind: "haggle.expired",
          params: { code: h.unit_code },
        } as const;
        await notifyUser(tx, h.buyer_id, { ...notice, link: "/dashboard/buyer" });
        await tellOwner(tx, unit, { ...notice, link: "/dashboard/landowner" }, "");
      }
      ended += 1;
    });
  }
  return ended;
}

async function startTalk(
  db: Db,
  actor: Actor,
  unitCode: string,
  mode: "ask" | "offer",
  price: number,
  currency: Currency,
  country: string,
): Promise<{ haggleId: string; price: number }> {
  const role = authorize(actor, "unit.buy");
  await expireHaggles(db);
  return db.transaction(async (tx) => {
    const unit = await unitByCode(tx, unitCode);
    requireLedgerAccess(actor, unit.ledger);
    if (unit.state !== "issued")
      throw new DomainError("INVALID_TRANSITION", "This unit is not for sale right now.");
    let amount = price;
    let cur: Currency = currency;
    if (mode === "ask") {
      const listing = await first<{ price: string }>(
        tx,
        "SELECT price_bdt::text AS price FROM unit_listing WHERE unit_id::text = $1",
        [unit.id],
      );
      if (listing === undefined)
        throw new DomainError("INVALID_INPUT", "This unit has no asking price. Make an offer.");
      amount = Number(listing.price);
      cur = "BDT";
    } else {
      checkPrice(price, currency);
    }
    const busy = await first(
      tx,
      "SELECT 1 FROM haggle WHERE unit_id::text = $1 AND status IN ('open', 'agreed', 'paid', 'sold')",
      [unit.id],
    );
    if (busy !== undefined)
      throw new DomainError("INVALID_TRANSITION", "Someone else is already buying this unit.");
    const row = await first<{ id: string }>(
      tx,
      `INSERT INTO haggle (unit_id, buyer_id, status, turn, currency, country, buyer_price,
                           agreed_price, expires_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, now() + ($9 || ' minutes')::interval)
       RETURNING id::text AS id`,
      [
        unit.id,
        actor.id,
        mode === "ask" ? "agreed" : "open",
        mode === "ask" ? null : "seller",
        cur,
        country.trim().slice(0, 80),
        mode === "ask" ? null : amount,
        mode === "ask" ? amount : null,
        String(HAGGLE_MINUTES),
      ],
    );
    const id = row?.id ?? "";
    await logEvent(tx, id, actor.id, mode === "ask" ? "took_asking_price" : "offer", amount, cur);
    await audit(
      tx,
      actor,
      role,
      mode === "ask" ? "haggle.agreed" : "haggle.offer",
      { type: "unit", id: unit.code },
      { haggleId: id, price: amount, currency: cur },
    );
    const params = { code: unit.code, buyer: actor.name, price: money(amount), currency: cur };
    await tellOwner(
      tx,
      unit,
      {
        kind: mode === "ask" ? "haggle.agreed" : "haggle.offer",
        params: mode === "ask" ? { ...params, side: "seller" } : params,
        link: "/dashboard/landowner",
      },
      actor.id,
    );
    return { haggleId: id, price: amount };
  });
}

/** The buyer takes the asking price as it is. No talk is needed. */
export async function takeAskingPrice(
  db: Db,
  actor: Actor,
  unitCode: string,
  country: string,
): Promise<{ haggleId: string; price: number }> {
  return startTalk(db, actor, unitCode, "ask", 0, "BDT", country);
}

/** The buyer offers their own price. The landowner has to answer. */
export async function makeOffer(
  db: Db,
  actor: Actor,
  input: {
    readonly unitCode: string;
    readonly price: number;
    readonly currency: Currency;
    readonly country: string;
  },
): Promise<{ haggleId: string; price: number }> {
  return startTalk(db, actor, input.unitCode, "offer", input.price, input.currency, input.country);
}

/** The landowner answers an offer: accept it, answer with one price of their own, or refuse. */
export async function answerOffer(
  db: Db,
  actor: Actor,
  input: {
    readonly haggleId: string;
    readonly answer: "accept" | "counter" | "refuse";
    readonly price?: number;
  },
): Promise<void> {
  const role = authorize(actor, "sale.confirm");
  await expireHaggles(db);
  await db.transaction(async (tx) => {
    const h = await must<HaggleRow>(
      tx,
      `${SELECT} WHERE h.id::text = $1 FOR UPDATE OF h`,
      [input.haggleId],
      "No such offer.",
    );
    if (h.owner_id !== actor.id)
      throw new DomainError("FORBIDDEN", "Only the owner of this land can answer.");
    if (h.status !== "open" || h.turn !== "seller")
      throw new DomainError("INVALID_TRANSITION", "This offer is no longer waiting for you.");
    const offered = Number(h.buyer_price);
    const params = { code: h.unit_code, currency: h.currency };
    if (input.answer === "accept") {
      await tx.query(
        `UPDATE haggle SET status = 'agreed', turn = NULL, agreed_price = buyer_price,
                expires_at = now() + ($2 || ' minutes')::interval, updated_at = now()
          WHERE id::text = $1`,
        [h.id, String(HAGGLE_MINUTES)],
      );
      await logEvent(tx, h.id, actor.id, "accepted_offer", offered, h.currency);
      await notifyUser(
        tx,
        h.buyer_id,
        {
          kind: "haggle.agreed",
          params: { ...params, price: money(offered), side: "buyer" },
          link: "/dashboard/buyer",
        },
        actor.id,
      );
    } else if (input.answer === "counter") {
      const price = input.price ?? 0;
      checkPrice(price, h.currency);
      await tx.query(
        `UPDATE haggle SET turn = 'buyer', seller_price = $2,
                expires_at = now() + ($3 || ' minutes')::interval, updated_at = now()
          WHERE id::text = $1`,
        [h.id, price, String(HAGGLE_MINUTES)],
      );
      await logEvent(tx, h.id, actor.id, "counter", price, h.currency);
      await notifyUser(
        tx,
        h.buyer_id,
        {
          kind: "haggle.counter",
          params: { ...params, price: money(price) },
          link: "/dashboard/buyer",
        },
        actor.id,
      );
    } else {
      await tx.query(
        "UPDATE haggle SET status = 'ended', ended_reason = 'refused_by_seller', turn = NULL, updated_at = now() WHERE id::text = $1",
        [h.id],
      );
      await logEvent(tx, h.id, actor.id, "refused", null, null);
      await notifyUser(
        tx,
        h.buyer_id,
        {
          kind: "haggle.refused",
          params: { code: h.unit_code, by: "seller" },
          link: "/dashboard/buyer",
        },
        actor.id,
      );
    }
    await audit(
      tx,
      actor,
      role,
      `haggle.${input.answer}`,
      { type: "unit", id: h.unit_code },
      { haggleId: h.id, price: input.price ?? null },
    );
  });
}

/** The buyer answers the landowner's counter price: take it, or end the talk. */
export async function answerCounter(
  db: Db,
  actor: Actor,
  input: { readonly haggleId: string; readonly accept: boolean },
): Promise<void> {
  const role = authorize(actor, "unit.buy");
  await expireHaggles(db);
  await db.transaction(async (tx) => {
    const h = await must<HaggleRow>(
      tx,
      `${SELECT} WHERE h.id::text = $1 FOR UPDATE OF h`,
      [input.haggleId],
      "No such offer.",
    );
    if (h.buyer_id !== actor.id)
      throw new DomainError("FORBIDDEN", "Only the buyer can answer this.");
    if (h.status !== "open" || h.turn !== "buyer")
      throw new DomainError("INVALID_TRANSITION", "This price is no longer waiting for you.");
    const unit = await unitByCode(tx, h.unit_code);
    const countered = Number(h.seller_price);
    if (input.accept) {
      await tx.query(
        `UPDATE haggle SET status = 'agreed', turn = NULL, agreed_price = seller_price,
                expires_at = now() + ($2 || ' minutes')::interval, updated_at = now()
          WHERE id::text = $1`,
        [h.id, String(HAGGLE_MINUTES)],
      );
      await logEvent(tx, h.id, actor.id, "accepted_counter", countered, h.currency);
      await tellOwner(
        tx,
        unit,
        {
          kind: "haggle.agreed",
          params: {
            code: h.unit_code,
            buyer: h.buyer,
            price: money(countered),
            currency: h.currency,
            side: "seller",
          },
          link: "/dashboard/landowner",
        },
        actor.id,
      );
    } else {
      await tx.query(
        "UPDATE haggle SET status = 'ended', ended_reason = 'refused_by_buyer', turn = NULL, updated_at = now() WHERE id::text = $1",
        [h.id],
      );
      await logEvent(tx, h.id, actor.id, "refused", null, null);
      await tellOwner(
        tx,
        unit,
        {
          kind: "haggle.refused",
          params: { code: h.unit_code, by: "buyer" },
          link: "/dashboard/landowner",
        },
        actor.id,
      );
    }
    await audit(
      tx,
      actor,
      role,
      input.accept ? "haggle.counter_accepted" : "haggle.counter_refused",
      { type: "unit", id: h.unit_code },
      { haggleId: h.id },
    );
  });
}

export interface HaggleView {
  readonly id: string;
  readonly unitCode: string;
  readonly buyerId: string;
  readonly buyer: string;
  readonly ownerId: string | null;
  readonly status: HaggleStatus;
  readonly turn: "seller" | "buyer" | null;
  readonly currency: Currency;
  readonly buyerPrice: number | null;
  readonly sellerPrice: number | null;
  readonly agreedPrice: number | null;
  readonly endedReason: string | null;
  readonly expiresAt: string | null;
  readonly events: readonly {
    readonly kind: string;
    readonly by: string | null;
    readonly amount: number | null;
    readonly currency: string | null;
    readonly at: string;
  }[];
}

/** Every talk with what was said, newest first. Ends the late ones first. */
export async function hagglesOf(db: Db): Promise<HaggleView[]> {
  await expireHaggles(db);
  const rows = await db.query<HaggleRow>(`${SELECT} ORDER BY h.id DESC`);
  const events = await db.query<{
    haggle_id: string;
    kind: string;
    by: string | null;
    amount: string | null;
    currency: string | null;
    at: unknown;
  }>(
    `SELECT e.haggle_id::text AS haggle_id, e.kind, u.name AS by, e.amount::text AS amount,
            e.currency, e.at
       FROM haggle_event e LEFT JOIN app_user u ON u.id = e.actor_id ORDER BY e.id`,
  );
  const num = (v: string | null): number | null => (v === null ? null : Number(v));
  return rows.rows.map((h) => ({
    id: h.id,
    unitCode: h.unit_code,
    buyerId: h.buyer_id,
    buyer: h.buyer,
    ownerId: h.owner_id,
    status: h.status,
    turn: h.turn,
    currency: h.currency,
    buyerPrice: num(h.buyer_price),
    sellerPrice: num(h.seller_price),
    agreedPrice: num(h.agreed_price),
    endedReason: h.ended_reason,
    expiresAt: h.expires_at === null ? null : new Date(h.expires_at as string | Date).toISOString(),
    events: events.rows
      .filter((e) => e.haggle_id === h.id)
      .map((e) => ({
        kind: e.kind,
        by: e.by,
        amount: num(e.amount),
        currency: e.currency,
        at: new Date(e.at as string | Date).toISOString(),
      })),
  }));
}
