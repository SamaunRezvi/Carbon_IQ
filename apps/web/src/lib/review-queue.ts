import { buildContext, detectRecord, type Layer } from "@carbon-iq/simulator";
import { simRecords } from "./sim-records";

export interface QueueEntry {
  readonly id: string;
  readonly site: string;
  readonly surveyedAt: string;
  readonly observed: number;
  readonly point: number;
  readonly layers: readonly Layer[];
}

/** Plain reason shown beside each layer, as the question a reviewer should ask. */
export const REASONS: Readonly<Record<Layer, string>> = {
  schema: "A value is missing or outside its allowed range.",
  duplicate: "Another plot sits within a few metres with almost the same value.",
  window: "Surveyed outside the dates of the other plots at its site.",
  model: "Far from what the model expects, more than at other sites.",
  learned: "Unusual against its two nearest plots at the same site.",
  spatial: "Far from every other plot at its site.",
  batch: "The batch it came in is off more than chance explains.",
  ledger: "Conflicts with a record already in the ledger.",
};

/**
 * Every registered record is compared with all the others. Records with at least one flag go
 * to a person; a flag asks for a look, it does not say the record is wrong. Most flagged first.
 */
export function reviewQueue(): { total: number; entries: QueueEntry[] } {
  const ctx = buildContext(simRecords);
  const entries: QueueEntry[] = [];
  for (const r of simRecords) {
    const d = detectRecord(
      r,
      ctx,
      simRecords.filter((o) => o !== r),
    );
    if (d.verdict === "pass") continue;
    entries.push({
      id: r.id,
      site: r.site,
      surveyedAt: r.surveyedAt,
      observed: r.observed,
      point: r.point,
      layers: d.layers,
    });
  }
  entries.sort((a, b) => b.layers.length - a.layers.length || a.id.localeCompare(b.id));
  return { total: simRecords.length, entries };
}
