// The bundler cannot locate MapLibre's worker file, so it is served from /vendor/maplibre instead.
import { copyFile, mkdir } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = dirname(fileURLToPath(import.meta.resolve("maplibre-gl")));
const target = join(import.meta.dirname, "..", "public", "vendor", "maplibre");
await mkdir(target, { recursive: true });
for (const name of ["maplibre-gl-worker.mjs", "maplibre-gl-shared.mjs"]) {
  await copyFile(join(dist, name), join(target, name));
}
