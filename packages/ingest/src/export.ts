import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { toGeoJson } from "./geojson.js";
import { readMangrove } from "./read.js";

// Usage: node dist/export.js <data folder> <output .json file>
const [folder, output] = process.argv.slice(2);
if (folder === undefined || output === undefined) {
  console.error("Usage: node dist/export.js <data folder> <output file>");
  process.exit(1);
}

const { subplots, excluded } = await readMangrove(folder);
for (const e of excluded) console.warn(`Excluded ${e.externalId}: ${e.reason}`);
await mkdir(dirname(output), { recursive: true });
await writeFile(output, `${JSON.stringify(toGeoJson(subplots))}\n`);
console.log(`Wrote ${String(subplots.length)} plots to ${output}`);
