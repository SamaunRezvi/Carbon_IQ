import { createHash } from "node:crypto";
import { readFile, stat } from "node:fs/promises";
import { join } from "node:path";
import pg from "pg";
import { readSheet } from "read-excel-file/node";
import { loadMangrove } from "./load.js";
import { aggregateSubplots, rowsToObjects, type Subplot } from "./mangrove.js";
import { MANGROVE_FILES } from "./sources.js";

// Usage: DATABASE_URL=... node dist/cli.js <folder holding the two tree .xlsx files>
const folder = process.argv[2];
const url = process.env.DATABASE_URL;
if (folder === undefined || url === undefined || url === "") {
  console.error("Usage: DATABASE_URL=<url> node dist/cli.js <data folder>");
  process.exit(1);
}

const subplots: Subplot[] = [];
let newest = 0;
for (const file of MANGROVE_FILES) {
  const path = join(folder, file.name);
  const md5 = createHash("md5")
    .update(await readFile(path))
    .digest("hex");
  if (md5 !== file.md5) {
    console.error(`${file.name} does not match the published checksum (${md5}).`);
    process.exit(1);
  }
  newest = Math.max(newest, (await stat(path)).mtimeMs);
  subplots.push(...aggregateSubplots(rowsToObjects(await readSheet(path)), file.stand));
}

const pool = new pg.Pool({ connectionString: url });
try {
  const result = await loadMangrove(pool, subplots, new Date(newest).toISOString().slice(0, 10));
  console.log(
    result.skipped
      ? `Already loaded (${String(result.plots)} plots). Nothing written.`
      : `Loaded ${String(result.plots)} plots.`,
  );
} finally {
  await pool.end();
}
