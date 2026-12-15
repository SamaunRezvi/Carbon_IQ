import { registryFile } from "@carbon-iq/db";
import { read } from "@/lib/server/db";
import { isSignedIn, testRolesEnabled } from "@/lib/server/identity";

export const dynamic = "force-dynamic";

/**
 * Machine-readable registry file (FR-27): every unit with its events, hashes and batch roots,
 * and the result of recomputing the chain. The file is for signed-in accounts. The sandbox file is
 * available only where test identities are switched on.
 */
export async function GET(request: Request): Promise<Response> {
  if (!(await isSignedIn()))
    return Response.json({ error: "Sign in to download the registry file." }, { status: 401 });
  const ledger = new URL(request.url).searchParams.get("ledger") === "sandbox" ? "sandbox" : "main";
  if (ledger === "sandbox" && !testRolesEnabled()) {
    return Response.json({ error: "The sandbox ledger is not published here." }, { status: 404 });
  }
  const outcome = await read((db) => registryFile(db, ledger));
  if (!outcome.ok) return Response.json({ error: outcome.reason }, { status: 503 });
  return new Response(JSON.stringify(outcome.value, null, 2), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="c6bd-registry-${ledger}-${outcome.value.generatedAt.slice(0, 10)}.json"`,
    },
  });
}
