import { DomainError, isRole, type Role } from "@carbon-iq/core";
import type { Db, Queryable } from "../db.js";
import { audit, authorize, first, type Actor } from "./context.js";

interface UserRow {
  id: string;
  email: string;
  name: string;
  is_test: boolean;
  disabled_at: Date | null;
  roles: string[] | null;
}

export interface UserRecord {
  readonly id: string;
  readonly email: string;
  readonly name: string;
  readonly roles: readonly Role[];
  readonly isTest: boolean;
  readonly disabled: boolean;
  /** Set on a signed-in session whose account has a temporary password still to be replaced. */
  readonly mustChangePassword?: boolean;
}

const SELECT_USER = `SELECT u.id::text AS id, u.email, u.name, u.is_test, u.disabled_at,
       array_remove(array_agg(r.role::text ORDER BY r.role), NULL) AS roles
  FROM app_user u LEFT JOIN user_role r ON r.user_id = u.id`;

const toRecord = (r: UserRow): UserRecord => ({
  id: r.id,
  email: r.email,
  name: r.name,
  roles: (r.roles ?? []).filter(isRole),
  isTest: r.is_test,
  disabled: r.disabled_at !== null,
});

export async function findUser(q: Queryable, id: string): Promise<UserRecord | null> {
  const row = await first<UserRow>(q, `${SELECT_USER} WHERE u.id::text = $1 GROUP BY u.id`, [id]);
  return row === undefined ? null : toRecord(row);
}

export async function listUsers(q: Queryable): Promise<UserRecord[]> {
  const rows = (await q.query<UserRow>(`${SELECT_USER} GROUP BY u.id ORDER BY u.is_test, u.name`))
    .rows;
  return rows.map(toRecord);
}

/** The actor a user record acts as. Disabled accounts cannot act at all. */
export function actorOf(user: UserRecord): Actor {
  if (user.disabled) throw new DomainError("FORBIDDEN", "This account is disabled.");
  return { id: user.id, name: user.name, roles: user.roles, isTest: user.isTest };
}

const TEST_NAMES: Readonly<Record<Role, string>> = {
  landowner: "Test landowner",
  auditor: "Test auditor",
  registry: "Test registry officer",
  regulator: "Test regulator",
  buyer: "Test buyer",
  admin: "Test administrator",
};

/**
 * The fixed test identity for a role, created on first use. It is marked as a test account, so
 * everything it does lands in the sandbox ledger and goes with the next purge.
 */
export async function testUser(db: Db, role: Role): Promise<UserRecord> {
  const email = `${role}@test-identity.invalid`;
  return db.transaction(async (tx) => {
    const existing = await first<{ id: string }>(
      tx,
      "SELECT id::text AS id FROM app_user WHERE lower(email) = $1",
      [email],
    );
    let id = existing?.id;
    if (id === undefined) {
      const created = await first<{ id: string }>(
        tx,
        "INSERT INTO app_user (email, name, is_test) VALUES ($1, $2, true) RETURNING id::text AS id",
        [email, TEST_NAMES[role]],
      );
      id = created?.id ?? "";
      await tx.query("INSERT INTO user_role (user_id, role) VALUES ($1, $2)", [id, role]);
      await audit(tx, null, null, "user.test_identity_created", { type: "user", id }, { role });
    }
    const user = await findUser(tx, id);
    if (user === null) throw new Error("Test identity vanished.");
    return user;
  });
}

export async function createUser(
  db: Db,
  actor: Actor,
  input: { readonly email: string; readonly name: string; readonly roles: readonly Role[] },
): Promise<UserRecord> {
  const role = authorize(actor, "user.manage");
  const email = input.email.trim();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new DomainError("INVALID_INPUT", "Enter a valid email address.");
  if (input.name.trim() === "") throw new DomainError("INVALID_INPUT", "Enter a name.");
  return db.transaction(async (tx) => {
    const taken = await first(tx, "SELECT 1 FROM app_user WHERE lower(email) = lower($1)", [email]);
    if (taken !== undefined)
      throw new DomainError("INVALID_INPUT", "That email already has an account.");
    const created = await first<{ id: string }>(
      tx,
      "INSERT INTO app_user (email, name, is_test) VALUES ($1, $2, $3) RETURNING id::text AS id",
      [email, input.name.trim(), actor.isTest],
    );
    const id = created?.id ?? "";
    for (const r of new Set(input.roles)) {
      await tx.query("INSERT INTO user_role (user_id, role, granted_by) VALUES ($1, $2, $3)", [
        id,
        r,
        actor.id,
      ]);
    }
    await audit(
      tx,
      actor,
      role,
      "user.created",
      { type: "user", id },
      { roles: [...new Set(input.roles)] },
    );
    const user = await findUser(tx, id);
    if (user === null) throw new Error("New user vanished.");
    return user;
  });
}

export async function setRoles(
  db: Db,
  actor: Actor,
  userId: string,
  roles: readonly Role[],
): Promise<UserRecord> {
  const role = authorize(actor, "user.manage");
  if (userId === actor.id && !roles.includes("admin") && actor.roles.includes("admin"))
    throw new DomainError("INVALID_INPUT", "You cannot remove your own administrator role.");
  return db.transaction(async (tx) => {
    const user = await findUser(tx, userId);
    if (user === null) throw new DomainError("INVALID_INPUT", "No such user.");
    if (user.isTest !== actor.isTest)
      throw new DomainError("FORBIDDEN", "Test and real accounts are managed separately.");
    await tx.query("DELETE FROM user_role WHERE user_id = $1", [userId]);
    for (const r of new Set(roles)) {
      await tx.query("INSERT INTO user_role (user_id, role, granted_by) VALUES ($1, $2, $3)", [
        userId,
        r,
        actor.id,
      ]);
    }
    await audit(
      tx,
      actor,
      role,
      "user.roles_set",
      { type: "user", id: userId },
      {
        before: [...user.roles],
        after: [...new Set(roles)],
      },
    );
    const updated = await findUser(tx, userId);
    if (updated === null) throw new Error("User vanished.");
    return updated;
  });
}

export async function setDisabled(
  db: Db,
  actor: Actor,
  userId: string,
  disabled: boolean,
): Promise<void> {
  const role = authorize(actor, "user.manage");
  if (userId === actor.id)
    throw new DomainError("INVALID_INPUT", "You cannot disable your own account.");
  await db.transaction(async (tx) => {
    const user = await findUser(tx, userId);
    if (user === null) throw new DomainError("INVALID_INPUT", "No such user.");
    if (user.isTest !== actor.isTest)
      throw new DomainError("FORBIDDEN", "Test and real accounts are managed separately.");
    await tx.query("UPDATE app_user SET disabled_at = $2 WHERE id = $1", [
      userId,
      disabled ? new Date().toISOString() : null,
    ]);
    await audit(tx, actor, role, disabled ? "user.disabled" : "user.enabled", {
      type: "user",
      id: userId,
    });
  });
}
