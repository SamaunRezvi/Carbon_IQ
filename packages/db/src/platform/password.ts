import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { DomainError } from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import { audit, authorize, first, type Actor } from "./context.js";
import { actorOf, findUser, type UserRecord } from "./users.js";

// scrypt with 32 MiB of memory per hash. The numbers are stored with each hash, so they can be
// raised later without locking anyone out.
const COST = { N: 32768, r: 8, p: 1 } as const;
const KEY_BYTES = 32;
const maxmem = (n: number, r: number): number => 128 * n * r * 2;

const derive = (password: string, salt: Buffer, n: number, r: number, p: number): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    scrypt(
      password.normalize("NFKC"),
      salt,
      KEY_BYTES,
      { N: n, r, p, maxmem: maxmem(n, r) },
      (error, key) => {
        if (error === null) resolve(key);
        else reject(error);
      },
    );
  });

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16);
  const key = await derive(password, salt, COST.N, COST.r, COST.p);
  return `scrypt$${String(COST.N)}$${String(COST.r)}$${String(COST.p)}$${salt.toString("base64")}$${key.toString("base64")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [kind, n, r, p, salt, key] = stored.split("$");
  if (kind !== "scrypt" || n === undefined || r === undefined || p === undefined) return false;
  if (salt === undefined || key === undefined) return false;
  const want = Buffer.from(key, "base64");
  const got = await derive(password, Buffer.from(salt, "base64"), Number(n), Number(r), Number(p));
  return want.length === got.length && timingSafeEqual(want, got);
}

export type PasswordProblem = "short" | "long" | "common" | "email";

const COMMON = new Set([
  "password12",
  "password123",
  "1234567890",
  "12345678910",
  "qwertyuiop",
  "qwerty12345",
  "iloveyou12",
  "admin12345",
  "welcome123",
  "letmein1234",
  "bangladesh",
  "bangladesh1",
  "bangladesh123",
  "carbon12345",
  "0123456789",
]);

/** Ten characters or more, and not something everybody tries first. Returns the problem, if any. */
export function passwordProblem(password: string, email: string): PasswordProblem | null {
  const p = password.normalize("NFKC");
  if (Array.from(p).length < 10) return "short";
  if (p.length > 200) return "long";
  const lower = p.toLowerCase();
  const local = email.trim().toLowerCase().split("@")[0] ?? "";
  if (lower === email.trim().toLowerCase() || (local.length >= 4 && lower.includes(local)))
    return "email";
  if (COMMON.has(lower) || new Set(p).size < 4) return "common";
  return null;
}

const sha = (text: string): string => createHash("sha256").update(text).digest("hex");
const normal = (email: string): string => email.trim().toLowerCase();

// ---------- Too many wrong passwords ----------

const WINDOW_MS = 15 * 60 * 1000;
export const MAX_FAILURES = 5;

async function lockedUntil(q: Queryable, key: string, now: Date): Promise<Date | null> {
  const row = await first<{ locked_until: Date | null }>(
    q,
    "SELECT locked_until FROM login_failure WHERE key = $1",
    [key],
  );
  return row?.locked_until != null && new Date(row.locked_until) > now
    ? new Date(row.locked_until)
    : null;
}

async function recordFailure(q: Queryable, key: string, now: Date): Promise<void> {
  const row = await first<{ failures: number; first_at: Date }>(
    q,
    "SELECT failures, first_at FROM login_failure WHERE key = $1",
    [key],
  );
  const fresh = row === undefined || now.getTime() - new Date(row.first_at).getTime() > WINDOW_MS;
  const failures = fresh ? 1 : row.failures + 1;
  const firstAt = fresh ? now : new Date(row.first_at);
  const lock = failures >= MAX_FAILURES ? new Date(now.getTime() + WINDOW_MS) : null;
  await q.query(
    `INSERT INTO login_failure (key, failures, first_at, locked_until) VALUES ($1, $2, $3, $4)
     ON CONFLICT (key) DO UPDATE SET failures = $2, first_at = $3, locked_until = $4`,
    [key, failures, firstAt.toISOString(), lock?.toISOString() ?? null],
  );
  // Old rows are of no use; clearing them as we go keeps the table small.
  await q.query("DELETE FROM login_failure WHERE first_at < $1 AND locked_until IS NULL", [
    new Date(now.getTime() - 24 * 60 * 60 * 1000).toISOString(),
  ]);
}

// ---------- Email links ----------

type TokenPurpose = "verify" | "reset";
const TOKEN_HOURS: Readonly<Record<TokenPurpose, number>> = { verify: 48, reset: 1 };

async function makeToken(
  q: Queryable,
  userId: string,
  purpose: TokenPurpose,
  now: Date,
): Promise<string> {
  const token = randomBytes(32).toString("base64url");
  await q.query(
    `INSERT INTO email_token (token_hash, user_id, purpose, created_at, expires_at)
     VALUES ($1, $2, $3, $4, $5)`,
    [
      sha(token),
      userId,
      purpose,
      now.toISOString(),
      new Date(now.getTime() + TOKEN_HOURS[purpose] * 3600 * 1000).toISOString(),
    ],
  );
  return token;
}

async function useToken(
  q: Queryable,
  token: string,
  purpose: TokenPurpose,
  now: Date,
): Promise<string | null> {
  const row = await first<{ user_id: string }>(
    q,
    `UPDATE email_token SET used_at = $3
      WHERE token_hash = $1 AND purpose = $2 AND used_at IS NULL AND expires_at > $3
      RETURNING user_id::text AS user_id`,
    [sha(token), purpose, now.toISOString()],
  );
  return row?.user_id ?? null;
}

async function endAllSessions(q: Queryable, userId: string): Promise<void> {
  await q.query(
    "UPDATE user_session SET ended_at = now() WHERE user_id = $1 AND ended_at IS NULL",
    [userId],
  );
}

// ---------- Sign up and sign in ----------

export type SignUpResult =
  | { readonly kind: "ok"; readonly user: UserRecord; readonly verifyToken: string }
  | { readonly kind: "exists" }
  | { readonly kind: "weak"; readonly problem: PasswordProblem };

/** Makes an account with no role, which can then ask to be a landowner or a buyer. */
export async function signUpWithPassword(
  db: Db,
  input: { readonly email: string; readonly name: string; readonly password: string },
  now: Date = new Date(),
): Promise<SignUpResult> {
  const email = normal(input.email);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 200)
    throw new DomainError("INVALID_INPUT", "Enter a valid email address.");
  const name = input.name.trim();
  if (name === "" || name.length > 120) throw new DomainError("INVALID_INPUT", "Enter a name.");
  const problem = passwordProblem(input.password, email);
  if (problem !== null) return { kind: "weak", problem };
  const hash = await hashPassword(input.password);
  return db.transaction(async (tx) => {
    const taken = await first(tx, "SELECT 1 FROM app_user WHERE lower(email) = $1", [email]);
    if (taken !== undefined) return { kind: "exists" } as const;
    const created = await first<{ id: string }>(
      tx,
      "INSERT INTO app_user (email, name, is_test) VALUES ($1, $2, false) RETURNING id::text AS id",
      [email, name],
    );
    const id = created?.id ?? "";
    await tx.query("INSERT INTO user_password (user_id, hash) VALUES ($1, $2)", [id, hash]);
    await audit(tx, null, null, "user.self_registered", { type: "user", id }, { with: "password" });
    const verifyToken = await makeToken(tx, id, "verify", now);
    const user = await findUser(tx, id);
    if (user === null) throw new Error("New account vanished.");
    return { kind: "ok", user, verifyToken } as const;
  });
}

export type PasswordSignIn =
  | { readonly kind: "ok"; readonly user: UserRecord }
  | { readonly kind: "wrong" }
  | { readonly kind: "locked"; readonly until: Date }
  | { readonly kind: "disabled" };

// A real hash to check against when the address is unknown, so the time taken does not tell.
let dummy: Promise<string> | null = null;
const dummyHash = (): Promise<string> => (dummy ??= hashPassword(randomBytes(12).toString("hex")));

export async function signInWithPassword(
  db: Db,
  emailInput: string,
  password: string,
  now: Date = new Date(),
): Promise<PasswordSignIn> {
  const email = normal(emailInput);
  const key = sha(email);
  // The two reads do not depend on each other, so they go out together.
  const [until, row] = await Promise.all([
    lockedUntil(db, key, now),
    first<{ id: string; hash: string }>(
      db,
      `SELECT u.id::text AS id, p.hash FROM app_user u JOIN user_password p ON p.user_id = u.id
        WHERE lower(u.email) = $1 AND NOT u.is_test`,
      [email],
    ),
  ]);
  if (until !== null) return { kind: "locked", until };
  const good = await verifyPassword(password, row?.hash ?? (await dummyHash()));
  if (row === undefined || !good) {
    await recordFailure(db, key, now);
    const after = await lockedUntil(db, key, now);
    return after === null ? { kind: "wrong" } : { kind: "locked", until: after };
  }
  const [, user] = await Promise.all([
    db.query("DELETE FROM login_failure WHERE key = $1", [key]),
    findUser(db, row.id),
  ]);
  if (user === null || user.isTest) return { kind: "wrong" };
  if (user.disabled) return { kind: "disabled" };
  return { kind: "ok", user };
}

/** True when the account has a temporary password that must be replaced before anything else. */
export async function mustChangePassword(q: Queryable, userId: string): Promise<boolean> {
  const row = await first<{ must_change: boolean }>(
    q,
    "SELECT must_change FROM user_password WHERE user_id = $1",
    [userId],
  );
  return row?.must_change === true;
}

export async function hasPassword(q: Queryable, userId: string): Promise<boolean> {
  return (await first(q, "SELECT 1 FROM user_password WHERE user_id = $1", [userId])) !== undefined;
}

export async function emailVerified(q: Queryable, userId: string): Promise<boolean> {
  const row = await first<{ v: Date | null }>(
    q,
    "SELECT email_verified_at AS v FROM app_user WHERE id = $1",
    [userId],
  );
  return row?.v != null;
}

// ---------- Changing a password ----------

export type ChangeResult =
  | { readonly kind: "ok" }
  | { readonly kind: "wrong_current" }
  | { readonly kind: "weak"; readonly problem: PasswordProblem }
  | { readonly kind: "unverified" };

/**
 * Sets a new password. An account that has one must give the current one. An account with none
 * (it signs in with Google) may add one once its address is known to be the person's own.
 * Every session is ended, so a stolen session does not outlive the change.
 */
export async function changePassword(
  db: Db,
  user: UserRecord,
  current: string,
  next: string,
): Promise<ChangeResult> {
  const problem = passwordProblem(next, user.email);
  if (problem !== null) return { kind: "weak", problem };
  const row = await first<{ hash: string }>(
    db,
    "SELECT hash FROM user_password WHERE user_id = $1",
    [user.id],
  );
  if (row !== undefined) {
    if (!(await verifyPassword(current, row.hash))) return { kind: "wrong_current" };
  } else if (!(await emailVerified(db, user.id))) {
    return { kind: "unverified" };
  }
  const hash = await hashPassword(next);
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO user_password (user_id, hash, must_change, updated_at) VALUES ($1, $2, false, now())
       ON CONFLICT (user_id) DO UPDATE SET hash = $2, must_change = false, updated_at = now()`,
      [user.id, hash],
    );
    await endAllSessions(tx, user.id);
    await audit(tx, actorOf(user), null, "user.password_changed", { type: "user", id: user.id });
  });
  return { kind: "ok" };
}

const TEMP_ALPHABET = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789";

/**
 * An administrator gives a person a temporary password, shown once to the administrator to pass
 * on. It must be replaced at the first sign-in. Test identities have no passwords.
 */
export async function issueTemporaryPassword(
  db: Db,
  actor: Actor,
  userId: string,
): Promise<{ readonly password: string }> {
  const role = authorize(actor, "user.manage");
  const user = await findUser(db, userId);
  if (user === null) throw new DomainError("INVALID_INPUT", "No such user.");
  if (user.isTest) throw new DomainError("FORBIDDEN", "Test identities have no password.");
  if (user.id === actor.id)
    throw new DomainError("INVALID_INPUT", "Use your account page to change your own password.");
  const password = Array.from(
    { length: 14 },
    () => TEMP_ALPHABET[randomInt(TEMP_ALPHABET.length)],
  ).join("");
  const hash = await hashPassword(password);
  await db.transaction(async (tx) => {
    await tx.query(
      `INSERT INTO user_password (user_id, hash, must_change, updated_at) VALUES ($1, $2, true, now())
       ON CONFLICT (user_id) DO UPDATE SET hash = $2, must_change = true, updated_at = now()`,
      [userId, hash],
    );
    await tx.query("DELETE FROM login_failure WHERE key = $1", [sha(normal(user.email))]);
    await endAllSessions(tx, userId);
    await audit(tx, actor, role, "user.password_issued", { type: "user", id: userId });
  });
  return { password };
}

// ---------- Links sent by email ----------

/** A fresh link to confirm the address of an account, or null when it is confirmed already. */
export async function newVerifyToken(
  db: Db,
  user: UserRecord,
  now: Date = new Date(),
): Promise<string | null> {
  if (await emailVerified(db, user.id)) return null;
  return makeToken(db, user.id, "verify", now);
}

/** Confirms an address from its link. Returns the account, or null when the link is no good. */
export async function verifyEmail(
  db: Db,
  token: string,
  now: Date = new Date(),
): Promise<UserRecord | null> {
  return db.transaction(async (tx) => {
    const id = await useToken(tx, token, "verify", now);
    if (id === null) return null;
    await tx.query(
      "UPDATE app_user SET email_verified_at = coalesce(email_verified_at, $2) WHERE id = $1",
      [id, now.toISOString()],
    );
    const user = await findUser(tx, id);
    if (user !== null)
      await audit(tx, actorOf(user), null, "user.email_verified", { type: "user", id });
    return user;
  });
}

/**
 * A link to choose a new password. Nothing is returned to the person asking, whether or not
 * the address has an account; the caller sends the link only when this gives one. At most one
 * link every two minutes per account.
 */
export async function requestPasswordReset(
  db: Db,
  emailInput: string,
  now: Date = new Date(),
): Promise<{ readonly user: UserRecord; readonly token: string } | null> {
  const email = normal(emailInput);
  const row = await first<{ id: string }>(
    db,
    "SELECT id::text AS id FROM app_user WHERE lower(email) = $1 AND NOT is_test AND disabled_at IS NULL",
    [email],
  );
  if (row === undefined) return null;
  const recent = await first(
    db,
    "SELECT 1 FROM email_token WHERE user_id = $1 AND purpose = 'reset' AND created_at > $2",
    [row.id, new Date(now.getTime() - 2 * 60 * 1000).toISOString()],
  );
  if (recent !== undefined) return null;
  const user = await findUser(db, row.id);
  if (user === null) return null;
  return { user, token: await makeToken(db, row.id, "reset", now) };
}

export type ResetResult =
  | { readonly kind: "ok"; readonly user: UserRecord }
  | { readonly kind: "bad_link" }
  | { readonly kind: "weak"; readonly problem: PasswordProblem };

export async function resetPassword(
  db: Db,
  token: string,
  next: string,
  now: Date = new Date(),
): Promise<ResetResult> {
  const owner = await first<{ email: string }>(
    db,
    `SELECT u.email FROM email_token t JOIN app_user u ON u.id = t.user_id
      WHERE t.token_hash = $1 AND t.purpose = 'reset' AND t.used_at IS NULL AND t.expires_at > $2`,
    [sha(token), now.toISOString()],
  );
  if (owner === undefined) return { kind: "bad_link" };
  const problem = passwordProblem(next, owner.email);
  if (problem !== null) return { kind: "weak", problem };
  const hash = await hashPassword(next);
  return db.transaction(async (tx) => {
    const id = await useToken(tx, token, "reset", now);
    if (id === null) return { kind: "bad_link" } as const;
    await tx.query(
      `INSERT INTO user_password (user_id, hash, must_change, updated_at) VALUES ($1, $2, false, now())
       ON CONFLICT (user_id) DO UPDATE SET hash = $2, must_change = false, updated_at = now()`,
      [id, hash],
    );
    // Using the link shows the person owns the address.
    await tx.query(
      "UPDATE app_user SET email_verified_at = coalesce(email_verified_at, $2) WHERE id = $1",
      [id, now.toISOString()],
    );
    await tx.query("DELETE FROM login_failure WHERE key = $1", [sha(normal(owner.email))]);
    await endAllSessions(tx, id);
    const user = await findUser(tx, id);
    if (user === null) throw new Error("Account vanished.");
    await audit(tx, actorOf(user), null, "user.password_reset", { type: "user", id });
    return { kind: "ok", user } as const;
  });
}
