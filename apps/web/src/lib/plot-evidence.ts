import { plots } from "./plots";
import { saplingsOf, treesOf, type Tree } from "./trees";
import { stemRecordRows, toCsv, type EvidenceSource } from "./twin/evidence";

/** What an auditor needs to check one surveyed plot against the published files. */
export interface PlotEvidence {
  readonly id: string;
  readonly site: string;
  readonly position: string | null;
  readonly ageYears: number | null;
  readonly surveyedAt: string | null;
  readonly trees: readonly Tree[];
  readonly saplings: readonly Tree[];
  /** The published files the plot's stems come from. */
  readonly files: readonly string[];
}

export const EVIDENCE_SOURCE: EvidenceSource = {
  title: plots.source.title,
  url: plots.source.url,
  version: plots.source.version,
};

/** The plot's measured stems with their records; null when no published plot has this id. */
export function plotEvidence(plotId: string): PlotEvidence | null {
  const plot = plots.features.find((f) => f.properties.id === plotId)?.properties;
  if (plot === undefined) return null;
  const trees = treesOf(plot.id);
  const saplings = saplingsOf(plot.id);
  const files = [...new Set([...trees, ...saplings].flatMap((t) => t.record?.file ?? []))];
  return {
    id: plot.id,
    site: plot.site,
    position: plot.position,
    ageYears: plot.ageYears,
    surveyedAt: plot.surveyedAt,
    trees,
    saplings,
    files,
  };
}

/** Stem records of the given plots, or of every published plot, as one CSV file. */
export function evidenceCsv(plotIds?: readonly string[]): string {
  const ids = plotIds ?? plots.features.map((f) => f.properties.id);
  return toCsv(
    ids.flatMap((id) => {
      const e = plotEvidence(id);
      return e === null ? [] : stemRecordRows(e.id, e.trees, e.saplings, EVIDENCE_SOURCE);
    }),
  );
}
