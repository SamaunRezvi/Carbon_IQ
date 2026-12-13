import { NextResponse } from "next/server";
import { requestLocale } from "@/lib/server/locale";
import { sessionAccount } from "@/lib/server/session";

export const dynamic = "force-dynamic";

/** Who is signed in, for the menu at the top of pages that are otherwise the same for everyone. */
export async function GET() {
  const [account, locale] = await Promise.all([sessionAccount(), requestLocale()]);
  return NextResponse.json(
    { name: account?.name ?? null, locale },
    { headers: { "cache-control": "no-store" } },
  );
}
