import { actorOf, testUser, type Actor, type Db } from "@carbon-iq/db";
import type { Role } from "@carbon-iq/core";

/**
 * Test identities let each role be tried before accounts exist. They are on only when
 * ENABLE_TEST_ROLES is "true", and never on a Vercel production deployment, whatever the
 * variable says. Everything a test identity does goes to the sandbox ledger.
 */
export function testRolesEnabled(): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  return process.env.ENABLE_TEST_ROLES === "true";
}

/**
 * Whether the person reading a public page is signed in. Consent and benefit share per plot
 * are shown only then. There are no accounts yet, so the answer is no until sign-in is built
 * and checks the session here. Test identities do not count: they act in workspaces only.
 */
export function signedIn(): boolean {
  return false;
}

/**
 * The person acting in a workspace. This is the single place identity is decided: today it is
 * a test identity or nobody; when accounts arrive it becomes the signed-in user, checked
 * against the workspace role.
 */
export async function currentActor(db: Db, role: Role): Promise<Actor | null> {
  if (testRolesEnabled()) return actorOf(await testUser(db, role));
  return null;
}
