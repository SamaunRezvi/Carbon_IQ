import { actorOf, testUser, type Actor, type Db } from "@carbon-iq/db";
import type { Role } from "@carbon-iq/core";
import { redirect } from "next/navigation";
import { landingFor } from "../home";
import { sessionAccount } from "./session";

/**
 * Test identities let each role be tried without a real account. They are on only when
 * ENABLE_TEST_ROLES is "true", and never on a Vercel production deployment, whatever the
 * variable says. Everything a test identity does goes to the sandbox ledger.
 */
export function testRolesEnabled(): boolean {
  if (process.env.VERCEL_ENV === "production") return false;
  return process.env.ENABLE_TEST_ROLES === "true";
}

/**
 * Whether the reader may see consent and benefit share per plot on public pages: only a
 * signed-in account that an administrator has given a role. Signing in alone is not enough,
 * because anyone can sign in. Test identities do not count: they act in workspaces only.
 */
export async function mayReadPrivate(): Promise<boolean> {
  const account = await sessionAccount();
  return (account?.roles.length ?? 0) > 0;
}

/**
 * The person acting in a workspace. This is the single place identity is decided: the
 * signed-in account when it holds the workspace's role, otherwise a test identity where those
 * are switched on, otherwise nobody, and the workspace is read only.
 */
export async function currentActor(db: Db, role: Role): Promise<Actor | null> {
  const account = await sessionAccount();
  // A temporary password has to be replaced before the account may do anything.
  if (account?.mustChangePassword !== true && account?.roles.includes(role) === true)
    return actorOf(account);
  if (testRolesEnabled()) return actorOf(await testUser(db, role));
  return null;
}

/**
 * Keeps a workspace for the people who hold its role. Someone not signed in goes to sign in, and
 * someone signed in without this role goes to their own workspace. Test identities (never on a
 * production deployment) may open any workspace.
 */
export async function requireWorkspace(role: Role): Promise<void> {
  if (testRolesEnabled()) return;
  const account = await sessionAccount();
  if (account === null) redirect(`/sign-in?next=/dashboard/${role}`);
  if (!account.roles.includes(role)) {
    redirect(landingFor(account.roles, account.mustChangePassword === true));
  }
}

/** Whether someone is signed in. Test identities count where they are switched on. */
export async function isSignedIn(): Promise<boolean> {
  return testRolesEnabled() || (await sessionAccount()) !== null;
}

/**
 * Pages that are not for the open public: a signed-out visitor is sent to sign in and brought
 * back to `next` afterwards. Any signed-in account may pass; roles are not needed.
 */
export async function requireSignIn(next: string): Promise<void> {
  if (!(await isSignedIn())) redirect(`/sign-in?next=${encodeURIComponent(next)}`);
}
