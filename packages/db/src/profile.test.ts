import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import {
  photoOf,
  removePhoto,
  renameUser,
  saveGooglePhoto,
  setOwnPhoto,
  signInWithGoogle,
  type UserRecord,
} from "./index.js";
import { memoryDb } from "./testing.js";

const GOOGLE = "https://lh3.googleusercontent.com/a/abc=s96-c";
const OWN = "data:image/png;base64,iVBORw0KGgo=";

describe("profile", () => {
  let db: Db;
  let user: UserRecord;
  beforeAll(async () => {
    db = await memoryDb();
    const g = await signInWithGoogle(
      db,
      { subject: "p-1", email: "pic@profile-test.invalid", emailVerified: true, name: "Pic" },
      [],
    );
    if (g.kind !== "ok") throw new Error("setup");
    user = g.user;
  });
  afterAll(async () => {
    await db.close();
  });

  it("keeps Google's picture and ignores a link from anywhere else", async () => {
    await saveGooglePhoto(db, user.id, "https://evil.invalid/x.png");
    expect(await photoOf(db, user.id)).toBeNull();
    await saveGooglePhoto(db, user.id, GOOGLE);
    expect(await photoOf(db, user.id)).toBe(GOOGLE);
  });

  it("never replaces a picture the person chose", async () => {
    await setOwnPhoto(db, user, OWN);
    await saveGooglePhoto(db, user.id, GOOGLE);
    expect(await photoOf(db, user.id)).toBe(OWN);
  });

  it("refuses a script, a big file or an odd type", async () => {
    await expect(setOwnPhoto(db, user, "data:image/svg+xml;base64,PHN2Zz4=")).rejects.toThrow();
    await expect(setOwnPhoto(db, user, "javascript:alert(1)")).rejects.toThrow();
    await expect(
      setOwnPhoto(db, user, `data:image/png;base64,${"A".repeat(230_000)}`),
    ).rejects.toThrow();
  });

  it("removes the picture and renames the account", async () => {
    await removePhoto(db, user);
    expect(await photoOf(db, user.id)).toBeNull();
    await renameUser(db, user, "  New   Name ");
    const row = await db.query<{ name: string }>("SELECT name FROM app_user WHERE id::text = $1", [
      user.id,
    ]);
    expect(row.rows[0]?.name).toBe("New Name");
    await expect(renameUser(db, user, "   ")).rejects.toThrow();
  });
});
