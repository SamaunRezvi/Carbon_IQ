import { mkdir } from "node:fs/promises";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

/**
 * A local PostgreSQL for development, kept in .local-db at the repository root. Start it, then
 * run the app with DATABASE_URL=postgresql://postgres@127.0.0.1:5433/postgres and run the
 * migrate and seed commands against the same URL. Nothing leaves this machine.
 */
const dir = new URL("../../../.local-db/", import.meta.url);
await mkdir(dir, { recursive: true });
const db = await PGlite.create(dir.pathname.replace(/^\/([A-Za-z]:)/, "$1"));
const port = Number(process.env.LOCAL_DB_PORT ?? "5433");
const server = new PGLiteSocketServer({ db, port, host: "127.0.0.1", maxConnections: 8 });
await server.start();
console.log(`Local database on 127.0.0.1:${String(port)}. Stop with Ctrl+C.`);
process.on("SIGINT", () => {
  void server
    .stop()
    .then(() => db.close())
    .then(() => process.exit(0));
});
