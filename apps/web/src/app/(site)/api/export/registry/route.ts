import { registryFile } from "@carbon-iq/db";
import { read } from "@/lib/server/db";
import { testRolesEnabled } from "@/lib/server/identity";

export const dynamic = "force-dynamic";

/**
 * Machine-readable registry file (FR-27): every unit with its events, hashes and batch roots,
 * and the result of recomputing the chain. The main ledger is public. The sandbox file is
 * available only where test identities are switched on.
 */
export async function GET(request: Request): Promise<Response> {
  const ledger = new URL(request.url).searchParams.get("ledger") === "sandbox" ? "sandbox" : "main";
  if (ledger === "sandbox" && !testRolesEnabled()) {
    return Response.json({ error: "The sandbox ledger is not published here." }, { status: 404 });
  }
  const outcome = await read((db) => registryFile(db, ledger));
  if (!outcome.ok) return Response.json({ error: outcome.reason }, { status: 503 });
  return new Response(JSON.stringify(outcome.value, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="c671-registry-${ledger}-${outcome.value.generatedAt.slice(0, 10)}.json"`,
    },
  });
}
