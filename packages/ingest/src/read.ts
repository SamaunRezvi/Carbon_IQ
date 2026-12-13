import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { readSheet } from "read-excel-file/node";
import {
  aggregateSubplots,
  collectSaplings,
  collectTrees,
  excludeMisplaced,
  rowsToObjects,
  SHEET_ROW,
  type Exclusion,
  type Subplot,
  type Tree,
} from "./mangrove.js";
import { dropDuplicates, readSoilRows, type SoilRead } from "./soil.js";
import { MANGROVE_FILES, SAPLING_FILES, SOIL_FILES } from "./sources.js";

export interface MangroveRead {
  readonly subplots: Subplot[];
  /** Subplots left out because their recorded position is inconsistent. */
  readonly excluded: Exclusion[];
  /** Measured trees of the kept subplots, by subplot id. */
  readonly trees: Map<string, Tree[]>;
  /** Measured saplings of the kept subplots, by subplot id. */
  readonly saplings: Map<string, Tree[]>;
  /** Date the newest file was saved locally, used as the retrieval date. */
  readonly retrievedAt: string;
}

/** Rows of a sheet with their row number in the file (the header is row 1), so a stem can be traced. */
const numbered = (rows: Record<string, unknown>[]): Record<string, unknown>[] =>
  rows.map((row, i) => ({ ...row, [SHEET_ROW]: i + 2 }));

async function verified(folder: string, name: string, md5: string): Promise<string> {
  const path = join(folder, name);
  const actual = createHash("md5")
    .update(await readFile(path))
    .digest("hex");
  if (actual !== md5) {
    throw new Error(`${name} does not match the published checksum (${actual})`);
  }
  return path;
}

/** Read the tree files from `folder`, refusing any file that differs from the published one. */
export async function readMangrove(folder: string): Promise<MangroveRead> {
  const all: Subplot[] = [];
  const sheets: Record<string, unknown>[] = [];
  let newest = 0;
  for (const file of MANGROVE_FILES) {
    const path = await verified(folder, file.name, file.md5);
    newest = Math.max(newest, (await stat(path)).mtimeMs);
    const rows = numbered(rowsToObjects(await readSheet(path)));
    sheets.push(...rows);
    all.push(...aggregateSubplots(rows, file.stand));
  }
  const { kept, excluded } = excludeMisplaced(all);
  const keep = new Set(kept.map((p) => p.externalId));
  const trees = collectTrees(sheets, keep);
  const saplingRows: Record<string, unknown>[] = [];
  for (const file of SAPLING_FILES) {
    const path = await verified(folder, file.name, file.md5);
    saplingRows.push(...numbered(rowsToObjects(await readSheet(path))));
  }
  const saplings = collectSaplings(saplingRows, keep);
  return {
    subplots: kept,
    excluded,
    trees,
    saplings,
    retrievedAt: new Date(newest).toISOString().slice(0, 10),
  };
}

/** Read both soil files from `folder`, refusing any file that differs from the published one. */
export async function readSoil(folder: string): Promise<SoilRead> {
  const parts: SoilRead[] = [];
  for (const file of SOIL_FILES) {
    const path = await verified(folder, file.name, file.md5);
    parts.push(readSoilRows(rowsToObjects(await readSheet(path)), file.stand));
  }
  return dropDuplicates({
    samples: parts.flatMap((p) => p.samples),
    setAside: parts.flatMap((p) => p.setAside),
    notes: parts.flatMap((p) => p.notes),
  });
}
