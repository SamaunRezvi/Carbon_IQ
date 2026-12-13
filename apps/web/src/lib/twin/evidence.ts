/**
 * Evidence view of the plot twin (mode 7): only measured stems, their labels and their source
 * records. Pure helpers shared by the scene, the page and the exports.
 */

/** Background of the evidence view: dark and plain, as point clouds are shown. */
export const EVIDENCE_BACKGROUND = "#1b211e";

/**
 * Stem colour by height, low to high: viridis without its darkest stop, which would vanish on
 * the dark background. Viridis stays readable with the common forms of colour blindness.
 */
export const HEIGHT_SCALE = ["#3b528b", "#21918c", "#5ec962", "#fde725"] as const;

const channels = (hex: string): [number, number, number] => [
  Number.parseInt(hex.slice(1, 3), 16),
  Number.parseInt(hex.slice(3, 5), 16),
  Number.parseInt(hex.slice(5, 7), 16),
];

/** Colour for a share of the tallest stem, 0 to 1, mixed in sRGB as a CSS gradient is. */
export function heightColour(share: number): string {
  const t =
    Math.min(Math.max(Number.isFinite(share) ? share : 0, 0), 1) * (HEIGHT_SCALE.length - 1);
  const i = Math.min(Math.floor(t), HEIGHT_SCALE.length - 2);
  const a = channels(HEIGHT_SCALE[i] ?? HEIGHT_SCALE[0]);
  const b = channels(HEIGHT_SCALE[i + 1] ?? HEIGHT_SCALE[3]);
  const f = t - i;
  return `#${a
    .map((v, k) =>
      Math.round(v + ((b[k] ?? v) - v) * f)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
}

/** Smallest diameter drawn, in metres, so that saplings a centimetre across can still be seen. */
export const MIN_DRAWN_DIAMETER = 0.08;

export interface EvidenceStem {
  readonly species: string;
  readonly dbh: number;
  readonly height: number;
  readonly record?: {
    readonly file: string;
    readonly row: number;
    readonly fieldNo: number | null;
  };
}

export interface EvidenceSource {
  readonly title: string;
  readonly url: string;
  readonly version?: string;
}

const cell = (v: string | number | null): string => {
  const s = v === null ? "" : String(v);
  return /[",\n]/.test(s) ? `"${s.replaceAll('"', '""')}"` : s;
};

/** Columns of the stem record files. */
export const STEM_RECORD_HEADER = [
  "plot",
  "tag",
  "kind",
  "species",
  "dbh_cm",
  "height_m",
  "source_file",
  "sheet_row",
  "field_no",
  "position",
  "dataset",
  "dataset_version",
] as const;

/** One row per stem of a plot, trees first, with the file, row and field number it comes from. */
export function stemRecordRows(
  plotId: string,
  trees: readonly EvidenceStem[],
  saplings: readonly EvidenceStem[],
  source: EvidenceSource,
): (string | number | null)[][] {
  const rows = (list: readonly EvidenceStem[], kind: "tree" | "sapling") =>
    list.map((t, i) => [
      plotId,
      `${kind === "tree" ? "T" : "S"}${String(i + 1)}`,
      kind,
      t.species,
      t.dbh,
      t.height,
      t.record?.file ?? null,
      t.record?.row ?? null,
      t.record?.fieldNo ?? null,
      "drawn, not surveyed",
      source.url,
      source.version ?? null,
    ]);
  return [...rows(trees, "tree"), ...rows(saplings, "sapling")];
}

/** The header and the rows as CSV text. */
export function toCsv(rows: readonly (readonly (string | number | null)[])[]): string {
  return `${[STEM_RECORD_HEADER, ...rows].map((r) => r.map(cell).join(",")).join("\n")}\n`;
}

/** Every stem of a plot with the file, row and field number it comes from, as CSV. */
export function stemRecordsCsv(
  plotId: string,
  trees: readonly EvidenceStem[],
  saplings: readonly EvidenceStem[],
  source: EvidenceSource,
): string {
  return toCsv(stemRecordRows(plotId, trees, saplings, source));
}

/** Where a stem's record is, in words. */
export function recordText(record: EvidenceStem["record"]): string | null {
  if (record === undefined) return null;
  const no = record.fieldNo === null ? "" : `, field no. ${String(record.fieldNo)}`;
  return `${record.file}, row ${String(record.row)}${no}`;
}
