import { Rng } from "./prng.js";
import { POSITIONS, type PlotRecord } from "./types.js";

/** Invented plots used only to test the simulator. They are not survey data. */
export function syntheticRecords(sites = 4, perSite = 14): PlotRecord[] {
  const rng = new Rng(99);
  const records: PlotRecord[] = [];
  for (let s = 0; s < sites; s++) {
    for (let i = 0; i < perSite; i++) {
      const observed = 60_000 * (1 + 0.4 * Math.sin(i + s));
      records.push({
        id: `S${String(s)}P${String(i)}`,
        site: `site-${String(s)}`,
        lat: 22 + s * 0.5 + i * 0.0001,
        lon: 90 + s * 0.5 + (i % 3) * 0.0004,
        age: 10 + i,
        position: POSITIONS[i % 3] ?? "Middle",
        observed,
        point: observed * Math.exp(rng.between(-0.25, 0.25)),
        surveyedAt: `2020-02-0${String(1 + s)}`,
      });
    }
  }
  return records;
}
