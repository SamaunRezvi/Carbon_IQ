import { isSignedIn } from "@/lib/server/identity";
import { evidenceCsv, plotEvidence } from "@/lib/plot-evidence";
import { plots } from "@/lib/plots";

/**
 * Stem records (FR-27): every measured tree and sapling with the published file, sheet row and
 * field number it comes from. Name plots with `?plot=` (repeatable); without one the file covers
 * the whole published data set. Read from the committed data files, so it needs no database.
 */
export async function GET(request: Request): Promise<Response> {
  if (!(await isSignedIn()))
    return Response.json({ error: "Sign in to download the stem records." }, { status: 401 });
  const asked = new URL(request.url).searchParams
    .getAll("plot")
    .map((p) => p.trim())
    .filter((p) => p !== "");
  const unknown = asked.filter((p) => plotEvidence(p) === null);
  if (unknown.length > 0) {
    return Response.json(
      { error: `No published plot has the id ${unknown.join(", ")}.` },
      { status: 404 },
    );
  }
  const ids = [...new Set(asked)];
  const name = ids.length === 1 ? ids[0] : ids.length === 0 ? "all" : `${String(ids.length)}-plots`;
  const version = plots.source.version.replaceAll(/\s+/g, "-");
  return new Response(evidenceCsv(ids.length === 0 ? undefined : ids), {
    headers: {
      "content-type": "text/csv; charset=utf-8",
      "content-disposition": `attachment; filename="c6bd-stem-records-${name ?? "all"}-${version}.csv"`,
    },
  });
}
