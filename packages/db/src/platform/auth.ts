import { notifyRole, notifyUser } from "./notify.js";
import { createHash, randomBytes } from "node:crypto";
import type { Db, Queryable } from "../db.js";
import { DomainError, isRole } from "@carbon-iq/core";
import { audit, authorize, first, type Actor } from "./context.js";
import { actorOf, findUser, type UserRecord } from "./users.js";

/** What Google says about the person, after the ID token has been checked. */
export interface GoogleClaims {
  /** Google's stable account id. */
  readonly subject: string;
  readonly email: string;
  readonly emailVerified: boolean;
  readonly name: string;
  /** The profile picture link, empty when Google gave none. */
  readonly picture?: string;
}

export type SignInResult =
  | { readonly kind: "ok"; readonly user: UserRecord }
  | { readonly kind: "unverified" }
  | { readonly kind: "disabled" }
  | { readonly kind: "linked_elsewhere" };

/** How long a session lasts from sign-in. It is not extended by use. */
export const SESSION_DAYS = 14;
// A session's last-seen time is written at most this often, so reads stay cheap.
const SEEN_EVERY_MS = 5 * 60 * 1000;

const hashToken = (token: string): string => createHash("sha256").update(token).digest("hex");

const normal = (email: string): string => email.trim().toLowerCase();

/**
 * Matches a Google account to a platform account. An account an administrator made is linked by
 * its address. An unknown address gets an account with no role, from which the person can ask
 * to be a landowner or a buyer; an address listed in `adminEmails` (set by whoever runs the
 * deployment) becomes an administrator instead. Test identities can never be signed into.
 */
export async function signInWithGoogle(
  db: Db,
  claims: GoogleClaims,
  adminEmails: readonly string[],
): Promise<SignInResult> {
  if (!claims.emailVerified) return { kind: "unverified" };
  const email = normal(claims.email);
  return db.transaction(async (tx) => {
    let userId = (
      await first<{ user_id: string }>(
        tx,
        "SELECT user_id::text AS user_id FROM user_identity WHERE provider = 'google' AND subject = $1",
        [claims.subject],
      )
    )?.user_id;
    let linked = false;
    if (userId === undefined) {
      const byEmail = await first<{ id: string; other: string | null }>(
        tx,
        `SELECT u.id::text AS id, i.subject AS other
           FROM app_user u
           LEFT JOIN user_identity i ON i.user_id = u.id AND i.provider = 'google'
          WHERE lower(u.email) = $1 AND NOT u.is_test`,
        [email],
      );
      if (byEmail?.other !== null && byEmail?.other !== undefined)
        return { kind: "linked_elsewhere" } as const;
      if (byEmail !== undefined) {
        // Google has shown the address is this person's. A password set on the account before
        // that was set by someone who had not shown it, so it is removed.
        const wasVerified = await first(
          tx,
          "SELECT 1 FROM app_user WHERE id::text = $1 AND email_verified_at IS NOT NULL",
          [byEmail.id],
        );
        if (wasVerified === undefined) {
          await tx.query("DELETE FROM user_password WHERE user_id::text = $1", [byEmail.id]);
          await tx.query(
            "UPDATE user_session SET ended_at = now() WHERE user_id::text = $1 AND ended_at IS NULL",
            [byEmail.id],
          );
        }
      }
      userId = byEmail?.id ?? (await newAccount(tx, email, claims.name, adminEmails));
      linked = true;
    }
    const user = await findUser(tx, userId);
    if (user === null || user.isTest) throw new Error("Signed-in account is missing.");
    if (user.disabled) return { kind: "disabled" } as const;
    // An address on the deployment's list that signed in before it was listed has no role yet;
    // it still becomes an administrator, so the order of setting up does not matter.
    let signedUser = user;
    if (user.roles.length === 0 && adminEmails.map(normal).includes(email)) {
      await tx.query("INSERT INTO user_role (user_id, role) VALUES ($1, 'admin')", [user.id]);
      await audit(tx, null, null, "user.admin_from_deployment", { type: "user", id: user.id });
      signedUser = (await findUser(tx, user.id)) ?? user;
    }
    await tx.query(
      "UPDATE app_user SET email_verified_at = coalesce(email_verified_at, now()) WHERE id::text = $1",
      [user.id],
    );
    if (linked) {
      await tx.query(
        "INSERT INTO user_identity (provider, subject, user_id, email) VALUES ('google', $1, $2, $3)",
        [claims.subject, user.id, email],
      );
      await audit(tx, actorOf(user), null, "user.google_linked", { type: "user", id: user.id });
    } else {
      await tx.query(
        "UPDATE user_identity SET email = $2, last_used_at = now() WHERE provider = 'google' AND subject = $1",
        [claims.subject, email],
      );
    }
    return { kind: "ok", user: signedUser } as const;
  });
}

async function newAccount(
  tx: Queryable,
  email: string,
  name: string,
  adminEmails: readonly string[],
): Promise<string> {
  const admin = adminEmails.map(normal).includes(email);
  const created = await first<{ id: string }>(
    tx,
    "INSERT INTO app_user (email, name, is_test, email_verified_at) VALUES ($1, $2, false, now()) RETURNING id::text AS id",
    [email, name.trim() === "" ? email : name.trim()],
  );
  const id = created?.id;
  if (id === undefined) throw new Error("New account vanished.");
  if (admin) {
    await tx.query("INSERT INTO user_role (user_id, role) VALUES ($1, 'admin')", [id]);
    await audit(tx, null, null, "user.admin_from_deployment", { type: "user", id });
  } else {
    await audit(tx, null, null, "user.self_registered", { type: "user", id });
  }
  return id;
}

/** Starts a session and returns the token for the cookie. Only its hash is stored. */
export async function startSession(
  db: Db,
  user: UserRecord,
  now: Date = new Date(),
): Promise<{ readonly token: string; readonly expiresAt: Date }> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(now.getTime() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  await db.transaction(async (tx) => {
    await tx.query(
      "INSERT INTO user_session (token_hash, user_id, created_at, expires_at, last_seen_at) VALUES ($1, $2, $3, $4, $3)",
      [hashToken(token), user.id, now.toISOString(), expiresAt.toISOString()],
    );
    await audit(tx, actorOf(user), null, "user.signed_in", { type: "user", id: user.id });
  });
  return { token, expiresAt };
}

/**
 * The account behind a session token, or null when the session is unknown, ended or expired,
 * or the account has been disabled since.
 */
export async function sessionUser(
  db: Db,
  token: string,
  now: Date = new Date(),
): Promise<UserRecord | null> {
  if (token === "") return null;
  // One round trip: the session, the account, its roles and the password flag together.
  const row = await first<{
    id: string;
    email: string;
    name: string;
    is_test: boolean;
    disabled_at: Date | null;
    roles: string[] | null;
    last_seen_at: Date;
    must_change: boolean;
  }>(
    db,
    `SELECT u.id::text AS id, u.email, u.name, u.is_test, u.disabled_at,
            array_remove(array_agg(r.role::text ORDER BY r.role), NULL) AS roles,
            s.last_seen_at,
            EXISTS (SELECT 1 FROM user_password p WHERE p.user_id = u.id AND p.must_change) AS must_change
       FROM user_session s
       JOIN app_user u ON u.id = s.user_id
       LEFT JOIN user_role r ON r.user_id = u.id
      WHERE s.token_hash = $1 AND s.ended_at IS NULL AND s.expires_at > $2
      GROUP BY u.id, s.last_seen_at`,
    [hashToken(token), now.toISOString()],
  );
  if (row?.disabled_at !== null || row.is_test) return null;
  if (now.getTime() - new Date(row.last_seen_at).getTime() > SEEN_EVERY_MS) {
    await db.query("UPDATE user_session SET last_seen_at = $2 WHERE token_hash = $1", [
      hashToken(token),
      now.toISOString(),
    ]);
  }
  const user: UserRecord = {
    id: row.id,
    email: row.email,
    name: row.name,
    roles: (row.roles ?? []).filter(isRole),
    isTest: row.is_test,
    disabled: false,
  };
  return row.must_change ? { ...user, mustChangePassword: true } : user;
}

/** Ends a session. Ending an unknown or already ended session does nothing. */
export async function endSession(db: Db, token: string): Promise<void> {
  if (token === "") return;
  await db.transaction(async (tx) => {
    const ended = await first<{ user_id: string }>(
      tx,
      `UPDATE user_session SET ended_at = now()
        WHERE token_hash = $1 AND ended_at IS NULL RETURNING user_id::text AS user_id`,
      [hashToken(token)],
    );
    if (ended === undefined) return;
    const user = await findUser(tx, ended.user_id);
    await audit(
      tx,
      user === null ? null : { id: user.id, name: user.name, roles: user.roles, isTest: false },
      null,
      "user.signed_out",
      { type: "user", id: ended.user_id },
    );
  });
}

/** The two roles a person may ask for after signing in on their own. */
export type AskableRole = "landowner" | "buyer";
export const ASKABLE_ROLES: readonly AskableRole[] = ["landowner", "buyer"];

export interface AccessRequest {
  readonly userId: string;
  readonly name: string;
  readonly email: string;
  readonly role: AskableRole;
  readonly note: string;
  readonly requestedAt: string;
  readonly decision: "approved" | "rejected" | null;
  readonly reason: string | null;
}

interface RequestRow {
  user_id: string;
  name: string;
  email: string;
  role: AskableRole;
  note: string;
  requested_at: Date;
  decision: "approved" | "rejected" | null;
  reason: string | null;
}

const SELECT_REQUEST = `SELECT r.user_id::text AS user_id, u.name, u.email, r.role::text AS role, r.note,
       r.requested_at, r.decision, r.reason
  FROM account_request r JOIN app_user u ON u.id = r.user_id`;

const toRequest = (r: RequestRow): AccessRequest => ({
  userId: r.user_id,
  name: r.name,
  email: r.email,
  role: r.role,
  note: r.note,
  requestedAt: new Date(r.requested_at).toISOString(),
  decision: r.decision,
  reason: r.reason,
});

/** The person's latest request, or null when they have not asked. */
export async function accessRequestOf(q: Queryable, userId: string): Promise<AccessRequest | null> {
  const row = await first<RequestRow>(q, `${SELECT_REQUEST} WHERE r.user_id::text = $1`, [userId]);
  return row === undefined ? null : toRequest(row);
}

/**
 * A signed-in person asks to act as a landowner or a buyer. A refused request can be made
 * again; a waiting one cannot be changed until it is decided.
 */
export async function requestAccess(
  db: Db,
  user: UserRecord,
  role: AskableRole,
  note: string,
): Promise<AccessRequest> {
  if (!ASKABLE_ROLES.includes(role))
    throw new DomainError("INVALID_INPUT", "Choose landowner or buyer.");
  if (user.isTest || user.disabled)
    throw new DomainError("FORBIDDEN", "This account cannot ask for a role.");
  if (user.roles.includes(role))
    throw new DomainError("INVALID_INPUT", "This account already has that role.");
  const text = note.trim().slice(0, 1000);
  return db.transaction(async (tx) => {
    const current = await accessRequestOf(tx, user.id);
    if (current !== null && current.decision === null)
      throw new DomainError("INVALID_INPUT", "A request is already waiting to be checked.");
    await tx.query(
      `INSERT INTO account_request (user_id, role, note) VALUES ($1, $2, $3)
       ON CONFLICT (user_id) DO UPDATE SET role = $2, note = $3, requested_at = now(),
         decision = NULL, reason = NULL, decided_by = NULL, decided_at = NULL`,
      [user.id, role, text],
    );
    await audit(
      tx,
      actorOf(user),
      null,
      "user.access_requested",
      { type: "user", id: user.id },
      {
        role,
      },
    );
    await notifyRole(
      tx,
      "admin",
      { kind: "access.requested", params: { name: user.name, role }, link: "/dashboard/admin" },
      user.id,
    );
    const saved = await accessRequestOf(tx, user.id);
    if (saved === null) throw new Error("Request vanished.");
    return saved;
  });
}

/** Requests still waiting for an administrator, oldest first. */
export async function waitingRequests(q: Queryable, actor: Actor): Promise<AccessRequest[]> {
  authorize(actor, "user.manage");
  if (actor.isTest) return [];
  const rows = await q.query<RequestRow>(
    `${SELECT_REQUEST} WHERE r.decision IS NULL AND u.disabled_at IS NULL ORDER BY r.requested_at`,
  );
  return rows.rows.map(toRequest);
}

/** An administrator approves a request, which gives the role, or refuses it with a reason. */
export async function decideAccess(
  db: Db,
  actor: Actor,
  userId: string,
  decision: "approved" | "rejected",
  reason: string,
): Promise<AccessRequest> {
  const role = authorize(actor, "user.manage");
  if (actor.isTest)
    throw new DomainError("FORBIDDEN", "A test identity cannot decide on real accounts.");
  if (decision === "rejected" && reason.trim() === "")
    throw new DomainError("INVALID_INPUT", "Say why the request is refused.");
  return db.transaction(async (tx) => {
    const request = await first<RequestRow>(
      tx,
      `${SELECT_REQUEST} WHERE r.user_id::text = $1 FOR UPDATE OF r`,
      [userId],
    );
    if (request?.decision !== null)
      throw new DomainError("INVALID_INPUT", "There is no waiting request for this account.");
    if (decision === "approved")
      await tx.query(
        `INSERT INTO user_role (user_id, role, granted_by) VALUES ($1, $2, $3)
         ON CONFLICT (user_id, role) DO NOTHING`,
        [request.user_id, request.role, actor.id],
      );
    await tx.query(
      `UPDATE account_request SET decision = $2, reason = $3, decided_by = $4, decided_at = now()
        WHERE user_id = $1`,
      [request.user_id, decision, decision === "rejected" ? reason.trim() : null, actor.id],
    );
    await audit(
      tx,
      actor,
      role,
      decision === "approved" ? "user.access_approved" : "user.access_rejected",
      { type: "user", id: request.user_id },
      { role: request.role },
    );
    await notifyUser(
      tx,
      request.user_id,
      decision === "approved"
        ? {
            kind: "access.approved",
            params: { role: request.role },
            link: `/dashboard/${request.role}`,
          }
        : {
            kind: "access.rejected",
            params: { role: request.role, reason: reason.trim() },
            link: "/account",
          },
      actor.id,
    );
    const saved = await accessRequestOf(tx, request.user_id);
    if (saved === null) throw new Error("Request vanished.");
    return saved;
  });
}
