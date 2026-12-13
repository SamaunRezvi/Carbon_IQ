import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import {
  actorOf,
  accessRequestOf,
  createUser,
  decideAccess,
  endSession,
  recentAudit,
  requestAccess,
  sessionUser,
  setDisabled,
  signInWithGoogle,
  waitingRequests,
  startSession,
  type GoogleClaims,
  type UserRecord,
} from "./index.js";
import { memoryDb } from "./testing.js";

const ADMINS = ["Owner@Auth-Test.invalid"];
const google = (subject: string, email: string, verified = true): GoogleClaims => ({
  subject,
  email,
  emailVerified: verified,
  name: "Person",
});

describe("sign-in with Google", () => {
  let db: Db;
  let admin: UserRecord;

  beforeAll(async () => {
    db = await memoryDb();
  });
  afterAll(async () => {
    await db.close();
  });

  it("makes the listed address an administrator on its first sign-in", async () => {
    const result = await signInWithGoogle(db, google("g-owner", "owner@auth-test.invalid"), ADMINS);
    expect(result.kind).toBe("ok");
    if (result.kind !== "ok") return;
    admin = result.user;
    expect(admin.roles).toEqual(["admin"]);
    expect(admin.isTest).toBe(false);
    const again = await signInWithGoogle(db, google("g-owner", "owner@auth-test.invalid"), ADMINS);
    expect(again.kind === "ok" && again.user.id).toBe(admin.id);
  });

  it("gives an unknown address an account with no role, and refuses an unverified address", async () => {
    const result = await signInWithGoogle(db, google("g-x", "farmer@auth-test.invalid"), ADMINS);
    expect(result.kind === "ok" && result.user.roles).toEqual([]);
    expect(
      (await signInWithGoogle(db, google("g-y", "owner@auth-test.invalid", false), ADMINS)).kind,
    ).toBe("unverified");
  });

  it("lets a person ask to be a landowner, and gives the role only when an administrator approves", async () => {
    const signed = await signInWithGoogle(db, google("g-x", "farmer@auth-test.invalid"), ADMINS);
    if (signed.kind !== "ok") throw new Error(signed.kind);
    const asked = await requestAccess(db, signed.user, "landowner", "Plot near Hatiya");
    expect(asked.decision).toBeNull();
    await expect(requestAccess(db, signed.user, "buyer", "")).rejects.toThrow(/already waiting/);
    expect((await waitingRequests(db, actorOf(admin))).map((r) => r.userId)).toEqual([
      signed.user.id,
    ]);
    await expect(decideAccess(db, actorOf(admin), signed.user.id, "rejected", " ")).rejects.toThrow(
      /why/,
    );
    await decideAccess(db, actorOf(admin), signed.user.id, "rejected", "No land papers yet");
    expect((await accessRequestOf(db, signed.user.id))?.reason).toBe("No land papers yet");

    await requestAccess(db, signed.user, "landowner", "Papers attached");
    await expect(
      decideAccess(
        db,
        { ...actorOf(signed.user), roles: ["landowner"] },
        signed.user.id,
        "approved",
        "",
      ),
    ).rejects.toThrow();
    const approved = await decideAccess(db, actorOf(admin), signed.user.id, "approved", "");
    expect(approved.decision).toBe("approved");
    const again = await signInWithGoogle(db, google("g-x", "farmer@auth-test.invalid"), ADMINS);
    expect(again.kind === "ok" && again.user.roles).toEqual(["landowner"]);
    expect(await waitingRequests(db, actorOf(admin))).toEqual([]);
  });

  it("makes a listed address an administrator even if it signed in before it was listed", async () => {
    const early = await signInWithGoogle(db, google("g-early", "early@auth-test.invalid"), ADMINS);
    expect(early.kind === "ok" && early.user.roles).toEqual([]);
    const later = await signInWithGoogle(db, google("g-early", "early@auth-test.invalid"), [
      ...ADMINS,
      "early@auth-test.invalid",
    ]);
    expect(later.kind === "ok" && later.user.roles).toEqual(["admin"]);
  });

  it("links an account the administrator made, by email, then keeps to the Google id", async () => {
    const made = await createUser(db, actorOf(admin), {
      email: "Auditor@Auth-Test.invalid",
      name: "An auditor",
      roles: ["auditor"],
    });
    const first = await signInWithGoogle(db, google("g-aud", "auditor@auth-test.invalid"), ADMINS);
    expect(first.kind === "ok" && first.user.id).toBe(made.id);
    // A second Google account with the same address cannot take the account over.
    expect(
      (await signInWithGoogle(db, google("g-other", "auditor@auth-test.invalid"), ADMINS)).kind,
    ).toBe("linked_elsewhere");
    // The link holds even if the Google address changes.
    const renamed = await signInWithGoogle(db, google("g-aud", "new@auth-test.invalid"), ADMINS);
    expect(renamed.kind === "ok" && renamed.user.id).toBe(made.id);
  });

  it("keeps a session until it is ended, expires, or the account is disabled", async () => {
    const result = await signInWithGoogle(db, google("g-aud", "auditor@auth-test.invalid"), ADMINS);
    if (result.kind !== "ok") throw new Error(result.kind);
    const now = new Date("2026-12-14T00:00:00Z");
    const { token, expiresAt } = await startSession(db, result.user, now);
    expect(token.length).toBeGreaterThan(40);
    expect((await sessionUser(db, token, now))?.id).toBe(result.user.id);
    expect(await sessionUser(db, `${token}x`, now)).toBeNull();
    expect(await sessionUser(db, token, new Date(expiresAt.getTime() + 1))).toBeNull();

    const stored = await db.query<{ token_hash: string }>("SELECT token_hash FROM user_session");
    expect(stored.rows.some((r) => r.token_hash === token)).toBe(false);

    await endSession(db, token);
    expect(await sessionUser(db, token, now)).toBeNull();

    const second = await startSession(db, result.user, now);
    await setDisabled(db, actorOf(admin), result.user.id, true);
    expect(await sessionUser(db, second.token, now)).toBeNull();
    expect((await signInWithGoogle(db, google("g-aud", "x@auth-test.invalid"), ADMINS)).kind).toBe(
      "disabled",
    );
  });

  it("writes sign-in, sign-out and linking to the audit log", async () => {
    const actions = (await recentAudit(db, 50)).map((e) => e.action);
    for (const a of [
      "user.admin_from_deployment",
      "user.self_registered",
      "user.access_requested",
      "user.access_approved",
      "user.access_rejected",
      "user.google_linked",
      "user.signed_in",
      "user.signed_out",
    ])
      expect(actions).toContain(a);
  });
});
