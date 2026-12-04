import { mkdir, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { toGeoJson } from "./geojson.js";
import { toTreeFile } from "./trees.js";
import { readMangrove } from "./read.js";
import { MANGROVE_SOURCE } from "./sources.js";

// Usage: node dist/export.js <data folder> <plots .json file> [<trees .json file>]
const [folder, output, treesOutput] = process.argv.slice(2);
if (folder === undefined || output === undefined) {
  console.error("Usage: node dist/export.js <data folder> <output file>");
  process.exit(1);
}

const { subplots, excluded, trees, saplings, retrievedAt } = await readMangrove(folder);
for (const e of excluded) console.warn(`Excluded ${e.externalId}: ${e.reason}`);
await mkdir(dirname(output), { recursive: true });
await writeFile(
  output,
  `${JSON.stringify(
    toGeoJson(subplots, {
      title: MANGROVE_SOURCE.title,
      attribution: MANGROVE_SOURCE.attribution,
      licence: MANGROVE_SOURCE.licence,
      url: MANGROVE_SOURCE.url,
      version: MANGROVE_SOURCE.version,
      retrievedAt,
      excluded: excluded.length,
    }),
  )}\n`,
);
console.log(`Wrote ${String(subplots.length)} plots to ${output}`);

if (treesOutput !== undefined) {
  await mkdir(dirname(treesOutput), { recursive: true });
  await writeFile(
    treesOutput,
    `${JSON.stringify(toTreeFile(trees, saplings))}
`,
  );
  console.log(`Wrote the trees of ${String(trees.size)} plots to ${treesOutput}`);
}
