// On a Vercel build with a database attached, bring the schema up to date and load the
// published survey once. Local builds never touch a database. The connection string is
// read from the environment by the CLI and is never printed.
import { spawnSync } from "node:child_process";
import { URL, fileURLToPath } from "node:url";

if (process.env.VERCEL !== "1" || !process.env.DATABASE_URL) {
  console.log("Database step skipped: not a Vercel build with a database.");
  process.exit(0);
}

const cli = fileURLToPath(new URL("../../../packages/db/dist/cli.js", import.meta.url));
for (const command of ["migrate", "seed"]) {
  const run = spawnSync(process.execPath, [cli, command], { stdio: "inherit" });
  if (run.status !== 0) {
    console.error(`Database ${command} failed.`);
    process.exit(run.status ?? 1);
  }
}
