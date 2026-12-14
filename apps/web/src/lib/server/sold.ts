import { soldPlotCodes } from "@carbon-iq/db";
import { read } from "@/lib/server/db";

/** Plots whose carbon unit has been sold. Empty when no database is connected. */
export async function soldPlots(): Promise<ReadonlySet<string>> {
  const out = await read((db) => soldPlotCodes(db));
  return new Set(out.ok ? out.value : []);
}
