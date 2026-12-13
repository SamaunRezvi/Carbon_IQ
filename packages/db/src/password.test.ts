import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import {
  actorOf,
  changePassword,
  createUser,
  hashPassword,
  hasPassword,
  issueTemporaryPassword,
  newVerifyToken,
  passwordProblem,
  requestPasswordReset,
  resetPassword,
  sessionUser,
  signInWithGoogle,
  signInWithPassword,
  signUpWithPassword,
  startSession,
  verifyEmail,
  verifyPassword,
  type UserRecord,
} from "./index.js";
import { memoryDb } from "./testing.js";

const GOOD = "river-boat-lantern-42";

describe("passwords", () => {
  it("checks a hash and refuses a wrong password", async () => {
    const hash = await hashPassword(GOOD);
    expect(hash.startsWith("scrypt$")).toBe(true);
    expect(await verifyPassword(GOOD, hash)).toBe(true);
    expect(await verifyPassword(GOOD + "x", hash)).toBe(false);
    expect(await hashPassword(GOOD)).not.toBe(hash);
  });

  it("names what is wrong with a weak password", () => {
    expect(passwordProblem("short1", "a@b.invalid")).toBe("short");
    expect(passwordProblem("password123", "a@b.invalid")).toBe("common");
    expect(passwordProblem("aaaaaaaaaaaa", "a@b.invalid")).toBe("common");
    expect(passwordProblem("rahimuddin-2026", "rahimuddin@b.invalid")).toBe("email");
    expect(passwordProblem(GOOD, "a@b.invalid")).toBeNull();
  });
});

describe("sign-up and sign-in with a password", () => {
  let db: Db;
  let admin: UserRecord;
  const t0 = new Date("2026-12-14T10:00:00Z");

  beforeAll(async () => {
    db = await memoryDb();
    const g = await signInWithGoogle(
      db,
      { subject: "a-1", email: "boss@pw-test.invalid", emailVerified: true, name: "Boss" },
      ["boss@pw-test.invalid"],
    );
    if (g.kind !== "ok") throw new Error("setup");
    admin = g.user;
  });
  afterAll(async () => {
    await db.close();
  });

  it("makes an account with no role and signs it in", async () => {
    const r = await signUpWithPassword(
      db,
      { email: "Farmer@pw-test.invalid", name: "Rahim", password: GOOD },
      t0,
    );
    expect(r.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(r.user.roles).toEqual([]);
    const s = await signInWithPassword(db, "farmer@PW-test.invalid", GOOD, t0);
    expect(s.kind).toBe("ok");
    expect(
      (
        await signUpWithPassword(
          db,
          { email: "farmer@pw-test.invalid", name: "X", password: GOOD },
          t0,
        )
      ).kind,
    ).toBe("exists");
    expect(
      (await signUpWithPassword(db, { email: "w@pw-test.invalid", name: "W", password: "abc" }, t0))
        .kind,
    ).toBe("weak");
  });

  it("gives no administrator role to a password account on the deployment's list", async () => {
    const r = await signUpWithPassword(
      db,
      { email: "other-boss@pw-test.invalid", name: "O", password: GOOD },
      t0,
    );
    expect(r.kind === "ok" && r.user.roles.length === 0).toBe(true);
  });

  it("locks after five wrong passwords, then lets the person in after fifteen minutes", async () => {
    for (let i = 0; i < 4; i++) {
      expect(
        (await signInWithPassword(db, "farmer@pw-test.invalid", "nope-nope-nope", t0)).kind,
      ).toBe("wrong");
    }
    expect(
      (await signInWithPassword(db, "farmer@pw-test.invalid", "nope-nope-nope", t0)).kind,
    ).toBe("locked");
    expect((await signInWithPassword(db, "farmer@pw-test.invalid", GOOD, t0)).kind).toBe("locked");
    const later = new Date(t0.getTime() + 16 * 60 * 1000);
    expect((await signInWithPassword(db, "farmer@pw-test.invalid", GOOD, later)).kind).toBe("ok");
  });

  it("treats an unknown address like a wrong password", async () => {
    expect((await signInWithPassword(db, "nobody@pw-test.invalid", GOOD, t0)).kind).toBe("wrong");
  });

  it("removes a password set by someone who had not shown the address when Google confirms it", async () => {
    const r = await signUpWithPassword(
      db,
      { email: "victim@pw-test.invalid", name: "Attacker", password: GOOD },
      t0,
    );
    expect(r.kind).toBe("ok");
    const g = await signInWithGoogle(
      db,
      { subject: "v-1", email: "victim@pw-test.invalid", emailVerified: true, name: "Victim" },
      [],
    );
    expect(g.kind).toBe("ok");
    if (r.kind !== "ok") return;
    expect(await hasPassword(db, r.user.id)).toBe(false);
    expect((await signInWithPassword(db, "victim@pw-test.invalid", GOOD, t0)).kind).toBe("wrong");
  });

  it("hands out a temporary password that must be replaced, and ends the old sessions", async () => {
    const staff = await createUser(db, actorOf(admin), {
      email: "auditor@pw-test.invalid",
      name: "Auditor",
      roles: ["auditor"],
    });
    const before = await startSession(db, staff);
    const { password } = await issueTemporaryPassword(db, actorOf(admin), staff.id);
    expect(await sessionUser(db, before.token)).toBeNull();
    const s = await signInWithPassword(db, "auditor@pw-test.invalid", password, t0);
    expect(s.kind).toBe("ok");
    if (s.kind !== "ok") return;
    const session = await startSession(db, s.user);
    expect((await sessionUser(db, session.token))?.mustChangePassword).toBe(true);
    expect((await changePassword(db, s.user, "wrong-current-pass", GOOD)).kind).toBe(
      "wrong_current",
    );
    expect((await changePassword(db, s.user, password, GOOD)).kind).toBe("ok");
    expect(await sessionUser(db, session.token)).toBeNull();
    const again = await signInWithPassword(db, "auditor@pw-test.invalid", GOOD, t0);
    expect(again.kind).toBe("ok");
    const next = await startSession(db, staff);
    expect((await sessionUser(db, next.token))?.mustChangePassword).toBeUndefined();
  });

  it("will not let someone but an administrator hand out a password", async () => {
    const r = await signUpWithPassword(
      db,
      { email: "nosy@pw-test.invalid", name: "Nosy", password: GOOD },
      t0,
    );
    if (r.kind !== "ok") throw new Error("setup");
    await expect(issueTemporaryPassword(db, actorOf(r.user), admin.id)).rejects.toThrow();
  });

  it("confirms an address from its link once", async () => {
    const r = await signUpWithPassword(
      db,
      { email: "link@pw-test.invalid", name: "Link", password: GOOD },
      t0,
    );
    if (r.kind !== "ok") throw new Error("setup");
    expect(await verifyEmail(db, "not-a-token", t0)).toBeNull();
    expect((await verifyEmail(db, r.verifyToken, t0))?.id).toBe(r.user.id);
    expect(await verifyEmail(db, r.verifyToken, t0)).toBeNull();
    expect(await newVerifyToken(db, r.user, t0)).toBeNull();
  });

  it("resets a password from a link that works once and ends old sessions", async () => {
    const r = await signUpWithPassword(
      db,
      { email: "reset@pw-test.invalid", name: "Reset", password: GOOD },
      t0,
    );
    if (r.kind !== "ok") throw new Error("setup");
    const old = await startSession(db, r.user);
    expect(await requestPasswordReset(db, "nobody@pw-test.invalid", t0)).toBeNull();
    const ask = await requestPasswordReset(db, "reset@pw-test.invalid", t0);
    expect(ask).not.toBeNull();
    expect(await requestPasswordReset(db, "reset@pw-test.invalid", t0)).toBeNull();
    if (ask === null) return;
    expect((await resetPassword(db, ask.token, "short", t0)).kind).toBe("weak");
    expect((await resetPassword(db, "bad-link", "another-long-pass-7", t0)).kind).toBe("bad_link");
    expect((await resetPassword(db, ask.token, "another-long-pass-7", t0)).kind).toBe("ok");
    expect((await resetPassword(db, ask.token, "another-long-pass-8", t0)).kind).toBe("bad_link");
    expect(await sessionUser(db, old.token)).toBeNull();
    expect(
      (await signInWithPassword(db, "reset@pw-test.invalid", "another-long-pass-7", t0)).kind,
    ).toBe("ok");
  });
});
