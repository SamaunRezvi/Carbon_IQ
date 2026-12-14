import { soldPlotParties } from "@carbon-iq/db";
import { read } from "@/lib/server/db";
import { sessionAccount } from "@/lib/server/session";
import type { SoldKind } from "@/lib/sold-words";

/**
 * Sold plots, each marked for the signed-in person: the seller sees that they sold it, the buyer
 * sees that they own it, everybody else sees "sold". Empty when no database is connected.
 */
export async function soldPlots(): Promise<Readonly<Record<string, SoldKind>>> {
  const out = await read((db) => soldPlotParties(db));
  if (!out.ok) return {};
  const me = (await sessionAccount())?.id ?? null;
  const marks: Record<string, SoldKind> = {};
  for (const r of out.value)
    marks[r.code] =
      me !== null && r.buyerId === me
        ? "owned_by_you"
        : me !== null && r.ownerId === me
          ? "sold_by_you"
          : "sold";
  return marks;
}
