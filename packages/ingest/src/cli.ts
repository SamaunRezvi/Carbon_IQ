import pg from "pg";
import { loadMangrove } from "./load.js";
import { readMangrove } from "./read.js";

// Usage: DATABASE_URL=... node dist/cli.js <folder holding the two tree .xlsx files>
const folder = process.argv[2];
const url = process.env.DATABASE_URL;
if (folder === undefined || url === undefined || url === "") {
  console.error("Usage: DATABASE_URL=<url> node dist/cli.js <data folder>");
  process.exit(1);
}

const { subplots, excluded, retrievedAt } = await readMangrove(folder);
for (const e of excluded) console.warn(`Excluded ${e.externalId}: ${e.reason}`);
const pool = new pg.Pool({ connectionString: url });
try {
  const result = await loadMangrove(pool, subplots, retrievedAt);
  console.log(
    result.skipped
      ? `Already loaded (${String(result.plots)} plots). Nothing written.`
      : `Loaded ${String(result.plots)} plots.`,
  );
} finally {
  await pool.end();
}
