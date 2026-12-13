import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { authorizeUrl, googleConfig, newPending } from "@/lib/server/google";
import { PENDING_COOKIE, cookieBase } from "@/lib/server/session";
import { callbackUrl, encodePending, signInWith } from "@/lib/server/signin-flow";

export const dynamic = "force-dynamic";

/** Sends the person to Google, keeping the values needed to check the way back. */
export async function GET(request: Request) {
  const config = googleConfig();
  if (config === null) return NextResponse.redirect(signInWith(request, "not_configured"));
  const pending = newPending(new URL(request.url).searchParams.get("next"));
  (await cookies()).set(PENDING_COOKIE, encodePending(pending), { ...cookieBase, maxAge: 600 });
  return NextResponse.redirect(authorizeUrl(config, callbackUrl(request), pending));
}
