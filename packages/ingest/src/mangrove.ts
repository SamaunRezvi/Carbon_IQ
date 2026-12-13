export type Stand = "plantation" | "reference";

export interface Subplot {
  readonly externalId: string;
  readonly stand: Stand;
  readonly site: string;
  readonly region: string;
  readonly position: string | null;
  readonly lat: number;
  readonly lon: number;
  readonly age: number | null;
  readonly measuredAt: string | null;
  readonly treeCount: number;
  /** Sum of DBH squared times height over the measured trees, in cm^2 m. A structure index, not carbon. */
  readonly structureIndex: number;
}

type Row = Readonly<Record<string, unknown>>;

function text(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

function number(value: unknown): number | null {
  return typeof value === "number" && Number.isFinite(value) ? value : null;
}

function isoDate(value: unknown): string | null {
  return value instanceof Date && !Number.isNaN(value.getTime())
    ? value.toISOString().slice(0, 10)
    : null;
}

/** Turn the sheet's header row and data rows into one object per row. */
export function rowsToObjects(sheet: readonly (readonly unknown[])[]): Row[] {
  const [header, ...rows] = sheet;
  if (header === undefined) return [];
  const names = header.map((h) => (typeof h === "string" ? h.trim() : ""));
  return rows.map((row) => Object.fromEntries(names.map((name, i) => [name, row[i]])));
}

/**
 * One subplot per `plot_id`. Trees without a diameter or height are skipped, and subplots
 * without coordinates are dropped because they cannot be placed on the map.
 */
export function aggregateSubplots(rows: readonly Row[], stand: Stand): Subplot[] {
  const byId = new Map<string, { first: Row; count: number; index: number }>();
  for (const row of rows) {
    const id = text(row.plot_id);
    const dbh = number(row.dbh);
    const height = number(row.height);
    if (id === null || dbh === null || height === null) continue;
    const entry = byId.get(id) ?? { first: row, count: 0, index: 0 };
    entry.count += 1;
    entry.index += dbh * dbh * height;
    byId.set(id, entry);
  }

  const subplots: Subplot[] = [];
  for (const [externalId, { first, count, index }] of byId) {
    const lat = number(first.lat);
    const lon = number(first.long);
    const site = text(first.site);
    const region = text(first.division);
    if (lat === null || lon === null || site === null || region === null) continue;
    subplots.push({
      externalId,
      stand,
      site,
      region,
      position: text(first.plot_position),
      lat,
      lon,
      age: number(first.age),
      measuredAt: isoDate(first.date),
      treeCount: count,
      structureIndex: index,
    });
  }
  return subplots;
}

/** Key under which the reader keeps each row's number in its sheet. */
export const SHEET_ROW = "__sheet_row";

/** Where a stem is in the published sheet: its row (header is row 1) and its number in the field. */
export interface StemRecord {
  readonly row: number;
  readonly fieldNo: number | null;
}

export interface Tree {
  readonly species: string;
  /** Diameter at breast height in cm. */
  readonly dbh: number;
  /** Height in m. */
  readonly height: number;
  /** Present when the row number of the sheet is known. */
  readonly record?: StemRecord;
}

/** The measured trees of the listed subplots, in sheet order. Unmeasured trees are skipped. */
export function collectTrees(rows: readonly Row[], keep: ReadonlySet<string>): Map<string, Tree[]> {
  const byPlot = new Map<string, Tree[]>();
  for (const row of rows) {
    const id = text(row.plot_id);
    const dbh = number(row.dbh);
    const height = number(row.height);
    if (id === null || !keep.has(id) || dbh === null || height === null) continue;
    const sheetRow = number(row[SHEET_ROW]);
    // The field number is "tree_no." in the tree sheets and "saplings_no." or "sapling_no."
    // in the sapling sheets.
    const fieldNo = number(row["tree_no."] ?? row["saplings_no."] ?? row["sapling_no."]);
    const tree: Tree = { species: text(row.species_name) ?? "Unknown", dbh, height };
    byPlot.set(id, [
      ...(byPlot.get(id) ?? []),
      sheetRow === null ? tree : { ...tree, record: { row: sheetRow, fieldNo } },
    ]);
  }
  return byPlot;
}

/**
 * Measured saplings of the listed subplots. The plantation sapling sheet names its columns `id`
 * and `ht`; the reference sheet uses `plot_id` and `height`, like the tree sheets.
 */
export function collectSaplings(
  rows: readonly Row[],
  keep: ReadonlySet<string>,
): Map<string, Tree[]> {
  return collectTrees(
    rows.map((row) => ({ ...row, plot_id: row.id ?? row.plot_id, height: row.ht ?? row.height })),
    keep,
  );
}

export interface Exclusion {
  readonly externalId: string;
  readonly reason: string;
}

// Subplots of one transect lie within about a kilometre of each other.
const TRANSECT_RADIUS_KM = 20;

function median(values: readonly number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length / 2)] ?? Number.NaN;
}

/** Plot ids look like WT6P1SP2: the transect is the part before the plot number. */
function transectOf(externalId: string): string {
  return /^(.+?)P\d+SP\d+$/.exec(externalId)?.[1] ?? externalId;
}

/**
 * Set aside subplots whose position disagrees with the rest of their transect. These are
 * recording errors in the published sheet. They are reported, never corrected by guesswork.
 */
export function excludeMisplaced(subplots: readonly Subplot[]): {
  kept: Subplot[];
  excluded: Exclusion[];
} {
  const groups = new Map<string, Subplot[]>();
  for (const p of subplots) {
    const key = `${p.stand}:${transectOf(p.externalId)}`;
    groups.set(key, [...(groups.get(key) ?? []), p]);
  }
  const kept: Subplot[] = [];
  const excluded: Exclusion[] = [];
  for (const members of groups.values()) {
    const lat0 = median(members.map((p) => p.lat));
    const lon0 = median(members.map((p) => p.lon));
    for (const p of members) {
      const dx = (p.lon - lon0) * 111.32 * Math.cos((lat0 * Math.PI) / 180);
      const dy = (p.lat - lat0) * 110.57;
      const km = Math.hypot(dx, dy);
      if (km > TRANSECT_RADIUS_KM) {
        excluded.push({
          externalId: p.externalId,
          reason: `${km.toFixed(0)} km from the other subplots of its transect`,
        });
      } else {
        kept.push(p);
      }
    }
  }
  return { kept, excluded };
}
