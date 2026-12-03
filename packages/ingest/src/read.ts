import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import { readSheet } from "read-excel-file/node";
import {
  aggregateSubplots,
  excludeMisplaced,
  rowsToObjects,
  type Exclusion,
  type Subplot,
} from "./mangrove.js";
import { MANGROVE_FILES } from "./sources.js";

export interface MangroveRead {
  readonly subplots: Subplot[];
  /** Subplots left out because their recorded position is inconsistent. */
  readonly excluded: Exclusion[];
  /** Date the newest file was saved locally, used as the retrieval date. */
  readonly retrievedAt: string;
}

/** Read the tree files from `folder`, refusing any file that differs from the published one. */
export async function readMangrove(folder: string): Promise<MangroveRead> {
  const all: Subplot[] = [];
  let newest = 0;
  for (const file of MANGROVE_FILES) {
    const path = join(folder, file.name);
    const md5 = createHash("md5")
      .update(await readFile(path))
      .digest("hex");
    if (md5 !== file.md5) {
      throw new Error(`${file.name} does not match the published checksum (${md5})`);
    }
    newest = Math.max(newest, (await stat(path)).mtimeMs);
    all.push(...aggregateSubplots(rowsToObjects(await readSheet(path)), file.stand));
  }
  const { kept, excluded } = excludeMisplaced(all);
  return { subplots: kept, excluded, retrievedAt: new Date(newest).toISOString().slice(0, 10) };
}
