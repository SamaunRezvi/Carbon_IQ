import { NextResponse } from "next/server";
import { requestLocale } from "@/lib/server/locale";
import { markNoticesRead, noticesFor } from "@/lib/server/notices";
import { sessionAccount } from "@/lib/server/session";

export const dynamic = "force-dynamic";

const NO_STORE = { "cache-control": "no-store" } as const;

/** The signed-in person's own notices. Nobody else's can be asked for: there is no id to send. */
export async function GET(): Promise<Response> {
  const account = await sessionAccount();
  if (account === null)
    return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: NO_STORE });
  return NextResponse.json(await noticesFor(account, await requestLocale()), { headers: NO_STORE });
}

/** Marks the person's own notices as read: `{ "ids": ["12"] }` or `{ "all": true }`. */
export async function POST(request: Request): Promise<Response> {
  // The session cookie is same-site only; a request that names another origin is refused too.
  const origin = request.headers.get("origin");
  if (origin !== null && origin !== new URL(request.url).origin)
    return NextResponse.json({ error: "Not allowed." }, { status: 403, headers: NO_STORE });
  const account = await sessionAccount();
  if (account === null)
    return NextResponse.json({ error: "Sign in first." }, { status: 401, headers: NO_STORE });
  let body: { ids?: unknown; all?: unknown } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Send JSON." }, { status: 400, headers: NO_STORE });
  }
  if (body.all === true) await markNoticesRead(account, "all");
  else if (Array.isArray(body.ids))
    await markNoticesRead(
      account,
      body.ids.filter((i): i is string => typeof i === "string"),
    );
  return NextResponse.json(await noticesFor(account, await requestLocale()), { headers: NO_STORE });
}
