import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Db } from "./db.js";
import { signInWithGoogle, takeAssistantQuota } from "./index.js";
import { memoryDb } from "./testing.js";

describe("the daily allowance of model replies", () => {
  let db: Db;
  let userId = "";
  beforeAll(async () => {
    db = await memoryDb();
    const r = await signInWithGoogle(
      db,
      { subject: "use-1", email: "person@use-test.invalid", emailVerified: true, name: "Person" },
      [],
    );
    if (r.kind !== "ok") throw new Error("setup");
    userId = r.user.id;
  }, 60_000);
  afterAll(async () => {
    await db.close();
  });

  it("allows up to the limit and then refuses", async () => {
    expect((await takeAssistantQuota(db, userId, 2)).allowed).toBe(true);
    expect((await takeAssistantQuota(db, userId, 2)).allowed).toBe(true);
    const third = await takeAssistantQuota(db, userId, 2);
    expect(third.allowed).toBe(false);
    expect(third.used).toBe(3);
  });
});
