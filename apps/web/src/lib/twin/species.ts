/**
 * Typical growth forms used to draw a measured tree. Height and stem diameter always come from
 * the survey. Everything in a form is a drawing choice: it was not measured.
 */
export type RootKind = "cone" | "pencil" | "peg" | "knee" | "none";

export interface Form {
  readonly name: string;
  /** Share of the height where the crown starts. */
  readonly crownStart: number;
  /** Crown width as a share of the height. */
  readonly crownWidth: number;
  /** Angle of the main branches from vertical, in degrees. */
  readonly branchAngle: number;
  readonly branches: readonly [number, number];
  /** How much branch tips bend down. */
  readonly droop: number;
  /** Size of one leaf cluster in metres. */
  readonly leafSize: number;
  readonly leafDensity: number;
  readonly leaf: string;
  readonly leafShape: "narrow" | "broad";
  readonly bark: string;
  readonly roots: RootKind;
  readonly buttress: number;
  /** How glossy the upper leaf surface is, 0 matte to 1 waxy. */
  readonly gloss: number;
  /** How much paler and greyer the leaf underside is, 0 to 1. */
  readonly underside: number;
  /** Share of leaves already turning before they fall, and the colour they turn. */
  readonly turning: { readonly share: number; readonly colour: string };
}

const FORMS = {
  sonneratia: {
    name: "Sonneratia",
    crownStart: 0.42,
    crownWidth: 0.38,
    branchAngle: 48,
    branches: [6, 9],
    droop: 0.55,
    leafSize: 1.1,
    leafDensity: 1,
    leaf: "#86a564",
    leafShape: "narrow",
    bark: "#7a6a58",
    roots: "cone",
    buttress: 0,
    underside: 0.2,
    gloss: 0.3,
    turning: { share: 0.04, colour: "#c9b24a" },
  },
  avicennia: {
    name: "Avicennia",
    crownStart: 0.3,
    crownWidth: 0.55,
    branchAngle: 62,
    branches: [5, 8],
    droop: 0.25,
    leafSize: 1.2,
    leafDensity: 1.1,
    leaf: "#7d9a5a",
    leafShape: "broad",
    bark: "#857a66",
    roots: "pencil",
    buttress: 0,
    underside: 0.55,
    gloss: 0.45,
    turning: { share: 0.03, colour: "#c4b04c" },
  },
  heritiera: {
    name: "Heritiera",
    crownStart: 0.5,
    crownWidth: 0.36,
    branchAngle: 45,
    branches: [5, 7],
    droop: 0.15,
    leafSize: 1.0,
    leafDensity: 1.2,
    leaf: "#4c7638",
    leafShape: "broad",
    bark: "#5d5248",
    roots: "peg",
    buttress: 0.9,
    underside: 0.35,
    gloss: 0.5,
    turning: { share: 0.05, colour: "#c98a3a" },
  },
  excoecaria: {
    name: "Excoecaria",
    crownStart: 0.32,
    crownWidth: 0.5,
    branchAngle: 55,
    branches: [6, 9],
    droop: 0.2,
    leafSize: 0.9,
    leafDensity: 1.3,
    leaf: "#5a8a3e",
    leafShape: "broad",
    bark: "#6c6258",
    roots: "none",
    buttress: 0.2,
    underside: 0.15,
    gloss: 0.4,
    turning: { share: 0.045, colour: "#b5482e" },
  },
  bruguiera: {
    name: "Bruguiera",
    crownStart: 0.45,
    crownWidth: 0.32,
    branchAngle: 42,
    branches: [5, 7],
    droop: 0.1,
    leafSize: 0.9,
    leafDensity: 1.2,
    leaf: "#447232",
    leafShape: "broad",
    bark: "#5a4c42",
    roots: "knee",
    buttress: 0.4,
    underside: 0.2,
    gloss: 0.6,
    turning: { share: 0.06, colour: "#d1b23a" },
  },
  xylocarpus: {
    name: "Xylocarpus",
    crownStart: 0.45,
    crownWidth: 0.42,
    branchAngle: 50,
    branches: [5, 8],
    droop: 0.15,
    leafSize: 1.0,
    leafDensity: 1.1,
    leaf: "#53813d",
    leafShape: "broad",
    bark: "#8b7a66",
    roots: "peg",
    buttress: 1,
    underside: 0.2,
    gloss: 0.5,
    turning: { share: 0.05, colour: "#b8762f" },
  },
  other: {
    name: "other",
    crownStart: 0.4,
    crownWidth: 0.42,
    branchAngle: 52,
    branches: [5, 8],
    droop: 0.2,
    leafSize: 1.0,
    leafDensity: 1.1,
    leaf: "#5a833c",
    leafShape: "broad",
    bark: "#6e645a",
    roots: "none",
    buttress: 0.2,
    underside: 0.2,
    gloss: 0.4,
    turning: { share: 0.04, colour: "#c4a647" },
  },
} as const satisfies Record<string, Form>;

export function formOf(species: string): Form {
  const s = species.toLowerCase();
  if (s.startsWith("sonneratia")) return FORMS.sonneratia;
  if (s.startsWith("avicennia")) return FORMS.avicennia;
  if (s.startsWith("heritiera")) return FORMS.heritiera;
  if (s.startsWith("excoecaria")) return FORMS.excoecaria;
  if (s.startsWith("bru") || s.startsWith("kandelia")) return FORMS.bruguiera;
  if (s.startsWith("xylocarpus")) return FORMS.xylocarpus;
  return FORMS.other;
}
