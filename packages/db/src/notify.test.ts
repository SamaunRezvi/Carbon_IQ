import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import {
  actorOf,
  decideAccess,
  markRead,
  notificationsOf,
  notifyRole,
  notifyUser,
  requestAccess,
  signInWithGoogle,
  type NoticeKind,
  type UserRecord,
} from "./index.js";
import { memoryDb } from "./testing.js";

const signIn = async (db: Db, n: string, admins: string[] = []): Promise<UserRecord> => {
  const r = await signInWithGoogle(
    db,
    { subject: `n-${n}`, email: `${n}@notify-test.invalid`, emailVerified: true, name: n },
    admins,
  );
  if (r.kind !== "ok") throw new Error("setup");
  return r.user;
};

describe("notifications", () => {
  let db: Db;
  let admin: UserRecord;
  let other: UserRecord;
  let farmer: UserRecord;
  beforeAll(async () => {
    db = await memoryDb();
    admin = await signIn(db, "boss", ["boss@notify-test.invalid"]);
    other = await signIn(db, "bystander");
    farmer = await signIn(db, "farmer");
  });
  afterAll(async () => {
    await db.close();
  });

  it("tells the administrators when someone asks for a role, and nobody else", async () => {
    await requestAccess(db, farmer, "landowner", "my land");
    const a = await notificationsOf(db, admin.id);
    expect(a.unread).toBe(1);
    expect(a.items[0]?.kind).toBe("access.requested");
    expect(a.items[0]?.params).toEqual({ name: "farmer", role: "landowner" });
    expect((await notificationsOf(db, other.id)).items).toHaveLength(0);
    expect((await notificationsOf(db, farmer.id)).items).toHaveLength(0);
  });

  it("tells only the person who asked when the answer is given", async () => {
    await decideAccess(db, actorOf(admin), farmer.id, "approved", "");
    const f = await notificationsOf(db, farmer.id);
    expect(f.items.map((i) => i.kind)).toEqual(["access.approved"]);
    expect(f.items[0]?.link).toBe("/dashboard/landowner");
    expect((await notificationsOf(db, other.id)).items).toHaveLength(0);
    // The administrator who decided is not told about their own decision.
    expect((await notificationsOf(db, admin.id)).items.map((i) => i.kind)).toEqual([
      "access.requested",
    ]);
  });

  it("marks only the reader's own notices as read", async () => {
    const mine = await notificationsOf(db, admin.id);
    const theirs = await notificationsOf(db, farmer.id);
    await markRead(
      db,
      farmer.id,
      mine.items.map((i) => i.id),
    );
    expect((await notificationsOf(db, admin.id)).unread).toBe(1);
    await markRead(db, farmer.id, "all");
    expect((await notificationsOf(db, farmer.id)).unread).toBe(0);
    expect(theirs.unread).toBe(1);
  });

  it("does not undo the real work when a notice cannot be written", async () => {
    const kind = "x".repeat(80) as NoticeKind;
    await db.transaction(async (tx) => {
      await notifyUser(tx, admin.id, { kind, params: {}, link: "/" });
      await notifyRole(tx, "admin", { kind, params: {}, link: "/" });
      await tx.query("UPDATE app_user SET name = 'still works' WHERE id::text = $1", [admin.id]);
    });
    const row = await db.query<{ name: string }>("SELECT name FROM app_user WHERE id::text = $1", [
      admin.id,
    ]);
    expect(row.rows[0]?.name).toBe("still works");
  });

  it("refuses a link that leaves the site", async () => {
    await db.transaction(async (tx) => {
      await notifyUser(tx, admin.id, {
        kind: "access.requested",
        params: {},
        link: "https://evil.invalid/",
      });
      await notifyUser(tx, admin.id, {
        kind: "access.requested",
        params: {},
        link: "//evil.invalid",
      });
    });
    const a = await notificationsOf(db, admin.id);
    expect(a.items.every((i) => i.link.startsWith("/"))).toBe(true);
  });
});
