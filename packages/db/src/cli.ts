import { readFile } from "node:fs/promises";
import pg from "pg";
import { fromPool } from "./db.js";
import { migrate } from "./migrate.js";
import { httpSender, runFeeder } from "./platform/feeder.js";
import { purgeSimulated } from "./platform/purge.js";
import { seedSurvey, type SeedInput, type SeedPlot } from "./platform/seed.js";
import { seedSoil, type SoilSeedInput } from "./platform/soil.js";

const DATA = new URL("../../../apps/web/src/data/", import.meta.url);

interface PlotsFile {
  source: SeedInput["source"];
  features: {
    geometry: { coordinates: [number, number] };
    properties: Omit<SeedPlot, "lon" | "lat" | "trees">;
  }[];
}

interface TreesFile {
  species: string[];
  /** [species index, dbh, height], then the sheet row and field number, which are not stored. */
  plots: Record<string, [number, number, number, ...(number | null)[]][]>;
}

async function readJson<T>(name: string): Promise<T> {
  return JSON.parse(await readFile(new URL(name, DATA), "utf8")) as T;
}

/** The published survey and its estimates, as exported for the web app. */
async function seedInput(): Promise<SeedInput> {
  const plots = await readJson<PlotsFile>("plots.json");
  const trees = await readJson<TreesFile>("trees.json");
  const estimates = await readJson<SeedInput["estimates"]>("estimates.json");
  return {
    source: plots.source,
    estimates,
    plots: plots.features.map((f) => ({
      ...f.properties,
      lon: f.geometry.coordinates[0],
      lat: f.geometry.coordinates[1],
      trees: (trees.plots[f.properties.id] ?? []).map(
        ([s, dbh, h]) => [trees.species[s] ?? "Unknown", dbh, h] as const,
      ),
    })),
  };
}

const url = process.env.DATABASE_URL;
if (url === undefined || url === "") {
  console.error("DATABASE_URL is not set");
  process.exit(1);
}

const [command = "migrate", ...args] = process.argv.slice(2);
const db = fromPool(new pg.Pool({ connectionString: url, max: 2 }));
try {
  if (command === "migrate") {
    const applied = await migrate(db);
    console.log(
      applied.length === 0 ? "Database is up to date." : `Applied: ${applied.join(", ")}`,
    );
  } else if (command === "seed") {
    const result = await seedSurvey(db, await seedInput());
    console.log(
      result.skipped
        ? "Survey already loaded."
        : `Loaded ${String(result.plots)} plots and ${String(result.estimates)} estimates.`,
    );
    const soil = await seedSoil(db, await readJson<SoilSeedInput>("soil.json"));
    console.log(
      soil.skipped
        ? "Soil samples already loaded."
        : `Loaded ${String(soil.samples)} soil samples (${String(soil.unmatched)} without a plot).`,
    );
  } else if (command === "feed") {
    const endpoint = args[0];
    if (endpoint === undefined) throw new Error("Usage: feed <readings endpoint URL>");
    const result = await runFeeder(db, httpSender(endpoint));
    console.log(`Sent ${String(result.sent)}: ${JSON.stringify(result.outcomes)}`);
  } else if (command === "purge-simulated") {
    if (!args.includes("--confirm"))
      throw new Error("This deletes all simulated and sandbox records. Add --confirm.");
    console.log(JSON.stringify(await purgeSimulated(db, null)));
  } else {
    throw new Error(`Unknown command ${command}. Use migrate, seed, feed or purge-simulated.`);
  }
} finally {
  await db.close();
}
