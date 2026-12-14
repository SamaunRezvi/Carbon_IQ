import { saveGooglePhoto, signInWithGoogle, startSession } from "@carbon-iq/db";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { landingFor } from "@/lib/home";
import { database } from "@/lib/server/db";
import { SignInError, adminEmails, finishSignIn, googleConfig } from "@/lib/server/google";
import { PENDING_COOKIE, SESSION_COOKIE, cookieBase } from "@/lib/server/session";
import { callbackUrl, decodePending, signInWith } from "@/lib/server/signin-flow";

export const dynamic = "force-dynamic";

/** Google sends the person back here. Checks the answer, then opens a session. */
export async function GET(request: Request) {
  const jar = await cookies();
  const pending = decodePending(jar.get(PENDING_COOKIE)?.value);
  jar.delete(PENDING_COOKIE);
  const query = new URL(request.url).searchParams;
  if (query.get("error") !== null) return NextResponse.redirect(signInWith(request, "cancelled"));

  const config = googleConfig();
  const db = database();
  if (config === null || db === null)
    return NextResponse.redirect(signInWith(request, "not_configured"));
  if (pending === null) return NextResponse.redirect(signInWith(request, "state"));

  try {
    const claims = await finishSignIn(config, callbackUrl(request), pending, {
      code: query.get("code"),
      state: query.get("state"),
    });
    const result = await signInWithGoogle(db, claims, adminEmails());
    if (result.kind !== "ok") return NextResponse.redirect(signInWith(request, result.kind));
    // The picture is a nicety: before its table exists, or if it fails, sign-in still works.
    const [, session] = await Promise.all([
      saveGooglePhoto(db, result.user.id, claims.picture ?? "").catch(() => undefined),
      startSession(db, result.user),
    ]);
    jar.set(SESSION_COOKIE, session.token, { ...cookieBase, expires: session.expiresAt });
    // Someone with no role yet goes to their account page to say who they are.
    const home = landingFor(result.user.roles, result.user.mustChangePassword === true);
    const next =
      pending.next === "/account" || result.user.mustChangePassword === true ? home : pending.next;
    return NextResponse.redirect(new URL(next, request.url));
  } catch (error) {
    if (error instanceof SignInError)
      return NextResponse.redirect(signInWith(request, error.code === "state" ? "state" : "token"));
    console.error("Sign-in failed", error);
    return NextResponse.redirect(signInWith(request, "server"));
  }
}
