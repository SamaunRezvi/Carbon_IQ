import type { Stand } from "./mangrove.js";

/**
 * The five layers both soil files use. Each core was cut from the middle of its layer
 * (`cored`), as the `sample_depth_collected` column records. Depths are in cm.
 */
export const SOIL_LAYERS = [
  { layer: 1, top: 0, bottom: 10, coredTop: 0, coredBottom: 10 },
  { layer: 2, top: 10, bottom: 30, coredTop: 15, coredBottom: 25 },
  { layer: 3, top: 30, bottom: 50, coredTop: 35, coredBottom: 45 },
  { layer: 4, top: 50, bottom: 75, coredTop: 57.5, coredBottom: 67.5 },
  { layer: 5, top: 75, bottom: 100, coredTop: 82.5, coredBottom: 92.5 },
] as const;

export interface SoilSample {
  /** Published sample id with any stray character removed, e.g. ET1P1SP1D1. */
  readonly sampleId: string;
  /** Subplot code, the same code the tree files use. */
  readonly subplot: string;
  readonly stand: Stand;
  readonly layer: number;
  readonly sampledAt: string | null;
  /** Bulk density in g cm-3, as published. */
  readonly bulkDensity: number;
  /** Oven-dry mass before ignition, g. */
  readonly dryMass: number;
  /** Mass left after ignition, g. */
  readonly ashMass: number;
  /** Loss on ignition in percent, as published. */
  readonly loi: number;
}

export interface SoilIssue {
  readonly sampleId: string;
  readonly reason: string;
}

export interface SoilRead {
  readonly samples: SoilSample[];
  /** Rows left out, each with the reason. */
  readonly setAside: SoilIssue[];
  /** Rows kept although one column disagreed with the rest; the disagreement is recorded. */
  readonly notes: SoilIssue[];
}

type Row = Readonly<Record<string, unknown>>;

const ID_PATTERN = /^([A-Z]T(\d+)P(\d+)SP(\d+))D(\d+)$/;
// Excel's 1900 date system: serial 25569 is 1970-01-01.
const EXCEL_EPOCH = 25569;
const DAY_MS = 86_400_000;

function number(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim() !== "") {
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }
  return null;
}

/** The first column present under any of the given names. The two files name columns differently. */
function pick(row: Row, ...names: string[]): unknown {
  for (const name of names) if (row[name] !== undefined) return row[name];
  return undefined;
}

function fromSerial(serial: number): Date {
  return new Date((serial - EXCEL_EPOCH) * DAY_MS);
}

/** The date column holds Excel day numbers in one file and may hold dates in another. */
export function sampleDate(value: unknown): string | null {
  if (value instanceof Date && !Number.isNaN(value.getTime())) {
    return value.toISOString().slice(0, 10);
  }
  const serial = number(value);
  return serial !== null && serial > 60 ? fromSerial(serial).toISOString().slice(0, 10) : null;
}

/**
 * A depth range such as "10-30". Excel read some of these as month and two-digit year when
 * the sheet was typed, so "10-30" is stored as day 11232, 1 October 1930. Reading that date
 * back as month-year recovers the range exactly; any other stored date is refused.
 */
export function depthRange(value: unknown): string | null {
  if (typeof value === "string") return value.trim().replace(/\s+/g, "");
  if (typeof value === "number" && Number.isInteger(value) && value > 60) {
    const d = fromSerial(value);
    if (d.getUTCDate() !== 1) return null;
    return `${String(d.getUTCMonth() + 1)}-${String(d.getUTCFullYear() % 100)}`;
  }
  return null;
}

function range(top: number, bottom: number): string {
  return `${String(top)}-${String(bottom)}`;
}

const round = (value: number, places: number): number => Number(value.toFixed(places));

/**
 * Check every row of one soil sheet. A row is kept only when its sample id, its field layer
 * and its cored depth all name the same layer and its weights add up. Anything else is set
 * aside with the reason, never corrected by guesswork.
 */
export function readSoilRows(rows: readonly Row[], stand: Stand): SoilRead {
  const samples: SoilSample[] = [];
  const setAside: SoilIssue[] = [];
  const notes: SoilIssue[] = [];

  for (const row of rows) {
    const raw = typeof row.sample_id === "string" ? row.sample_id.trim() : "";
    const sampleId = raw.replace(/[^A-Za-z0-9]/g, "").toUpperCase();
    const reject = (reason: string) => setAside.push({ sampleId: sampleId || "(blank)", reason });

    const id = ID_PATTERN.exec(sampleId);
    if (id === null) {
      reject("sample id does not follow the transect, plot, subplot, depth pattern");
      continue;
    }
    const [, subplot = "", transect, plot, sub, depth] = id;
    if (
      number(row.transect) !== Number(transect) ||
      number(row.plot) !== Number(plot) ||
      number(row.subplot) !== Number(sub)
    ) {
      reject(
        `sample id disagrees with its columns: transect ${String(row.transect)}, plot ${String(row.plot)}, subplot ${String(row.subplot)}`,
      );
      continue;
    }
    if (sampleId !== raw) notes.push({ sampleId, reason: `stray character in "${raw}" removed` });

    const field = depthRange(row.soil_depth_field);
    const cored = depthRange(row.sample_depth_collected);
    const layer = SOIL_LAYERS.find((l) => range(l.top, l.bottom) === field);
    if (layer === undefined) {
      reject(`field layer "${String(row.soil_depth_field)}" is not one of the five layers`);
      continue;
    }
    if (layer.layer !== Number(depth) || range(layer.coredTop, layer.coredBottom) !== cored) {
      reject(
        `depth columns disagree: id says layer ${String(depth)}, field layer ${String(field)}, cored ${String(cored)}`,
      );
      continue;
    }
    const depthNo = number(row["depth_no."]);
    if (depthNo !== layer.layer) {
      notes.push({
        sampleId,
        reason: `depth_no. says ${String(depthNo)}; sample id, field layer and cored depth say ${String(layer.layer)}`,
      });
    }

    const interval = number(row.depth_interval);
    if (interval !== layer.bottom - layer.top) {
      notes.push({
        sampleId,
        reason: `depth_interval says ${String(interval)}; layer ${String(layer.layer)} is ${String(layer.bottom - layer.top)} cm`,
      });
    }

    const bulkDensity = number(pick(row, "bulk_density", "BD"));
    const dryMass = number(pick(row, "dry_wt_g_bf", "wt_bf_g"));
    const ashMass = number(row.wt_g_af);
    const loss = number(pick(row, "loss_wt_g", "wt-loss"));
    const loi = number(pick(row, "loi", "LOI"));
    if (
      bulkDensity === null ||
      dryMass === null ||
      ashMass === null ||
      loss === null ||
      loi === null
    ) {
      reject("a weight, the bulk density or the loss on ignition is missing");
      continue;
    }
    if (bulkDensity <= 0 || dryMass <= 0 || ashMass < 0 || ashMass > dryMass || loi < 0) {
      reject("a weight or the bulk density is out of range");
      continue;
    }
    if (Math.abs(dryMass - ashMass - loss) > 1e-6) {
      reject("the weight lost does not equal the weight before minus the weight after");
      continue;
    }

    samples.push({
      sampleId,
      subplot,
      stand,
      layer: layer.layer,
      sampledAt: sampleDate(row.date),
      bulkDensity: round(bulkDensity, 6),
      dryMass: round(dryMass, 6),
      ashMass: round(ashMass, 6),
      // The sheet stores the percentage with floating point noise such as 7.309999999999995.
      loi: round(loi, 4),
    });
  }

  return { samples, setAside, notes };
}

/** Set aside every copy of a sample id that appears more than once: the copies disagree. */
export function dropDuplicates(read: SoilRead): SoilRead {
  const counts = new Map<string, number>();
  for (const s of read.samples) counts.set(s.sampleId, (counts.get(s.sampleId) ?? 0) + 1);
  const samples: SoilSample[] = [];
  const setAside = [...read.setAside];
  for (const s of read.samples) {
    const n = counts.get(s.sampleId) ?? 0;
    if (n > 1) {
      setAside.push({ sampleId: s.sampleId, reason: `sample id appears ${String(n)} times` });
    } else {
      samples.push(s);
    }
  }
  return { samples, setAside, notes: read.notes };
}

/** Set aside samples whose subplot has no plot on the map (no trees with coordinates). */
export function keepMapped(read: SoilRead, plots: ReadonlySet<string>): SoilRead {
  const samples: SoilSample[] = [];
  const setAside = [...read.setAside];
  for (const s of read.samples) {
    if (plots.has(s.subplot)) samples.push(s);
    else
      setAside.push({
        sampleId: s.sampleId,
        reason: `subplot ${s.subplot} has no plot on the map`,
      });
  }
  return { samples, setAside, notes: read.notes };
}

/** Loss on ignition worked out from the two weights, in percent. */
export function loiFromWeights(s: Pick<SoilSample, "dryMass" | "ashMass">): number {
  return (100 * (s.dryMass - s.ashMass)) / s.dryMass;
}

/** Values of one sample in the exported file, in the order of `SOIL_COLUMNS`. */
export type SoilRow = readonly [number, string | null, number, number, number, number];

export const SOIL_COLUMNS = [
  "layer",
  "sampledAt",
  "bulkDensity",
  "dryMass",
  "ashMass",
  "loi",
] as const;

/**
 * Compact file for the web app and the database seed: per subplot, one row per layer.
 * The sample id is the subplot code, "D" and the layer number.
 */
export interface SoilFile {
  readonly layers: typeof SOIL_LAYERS;
  readonly columns: typeof SOIL_COLUMNS;
  readonly units: Readonly<Record<string, string>>;
  readonly plots: Readonly<Record<string, readonly SoilRow[]>>;
  readonly setAside: readonly SoilIssue[];
  readonly notes: readonly SoilIssue[];
}

export function toSoilFile(read: SoilRead): SoilFile {
  const plots: Record<string, SoilRow[]> = {};
  const sorted = [...read.samples].sort(
    (a, b) => a.subplot.localeCompare(b.subplot) || a.layer - b.layer,
  );
  for (const s of sorted) {
    (plots[s.subplot] ??= []).push([
      s.layer,
      s.sampledAt,
      s.bulkDensity,
      s.dryMass,
      s.ashMass,
      s.loi,
    ]);
  }
  return {
    layers: SOIL_LAYERS,
    columns: SOIL_COLUMNS,
    units: {
      depth: "cm",
      bulkDensity: "g cm-3",
      dryMass: "g",
      ashMass: "g",
      loi: "percent, as published",
    },
    plots,
    setAside: read.setAside,
    notes: read.notes,
  };
}
