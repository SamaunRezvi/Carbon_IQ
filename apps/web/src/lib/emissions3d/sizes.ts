import type { Kiln } from "@carbon-iq/simulator/emissions";

/**
 * The sizes the 3D kiln is drawn to. Where a publication gives a size it is used and cited;
 * where none does, the size is drawn and says so, so the view never passes off a guess as a
 * measurement.
 */

export const FOOT = 0.3048;

export interface Size {
  readonly metres: number;
  /** The figure as published, in feet, or null when the size is drawn. */
  readonly feet: number | null;
  /** Where the figure was read, or null when the size is drawn. */
  readonly where: string | null;
  /** The part of the report it was read from, or null when the size is drawn. */
  readonly section: string | null;
}

const WB = "World Bank (2011), Report No. 60155-BD";

const published = (feet: number, where: string): Size => ({
  metres: feet * FOOT,
  feet,
  where: `${WB}, ${where}`,
  section: where,
});
const drawn = (metres: number): Size => ({ metres, feet: null, where: null, section: null });

export type Plan = "oval" | "rectangle" | "hall" | "tunnel";

export interface KilnLayout {
  readonly plan: Plan;
  readonly length: Size;
  readonly width: Size;
  readonly chimney: Size;
  /** A roof over the kiln, as the Hoffman kiln has, so it fires in the rains. */
  readonly roofed: boolean;
  /** An induced-draught fan at the foot of the chimney. */
  readonly fan: boolean;
  /**
   * Particles per cubic metre from the Brick Sector Roadmap. Used only to order how dark the
   * drawn smoke is between kiln types; the view does not model particles.
   */
  readonly particles: number;
}

export const PARTICLES_WHERE =
  "Bangladesh Brick Sector Roadmap 2019-2030, paragraph 20: 1,000+ particles per cubic metre for fixed chimney kilns, 500+ for zig-zag, 150-200 for hybrid Hoffman and 100 for tunnel kilns";

export const LAYOUT: Record<Kiln, KilnLayout> = {
  // Section 3.1: elliptical, about 250 ft by 60 ft, fixed chimney of 120-130 ft; Annex B gives
  // 120 ft (36.6 m) as the standard height.
  fck: {
    plan: "oval",
    length: published(250, "section 3.1"),
    width: published(60, "section 3.1"),
    chimney: published(120, "section 3.1 and Annex B"),
    roofed: false,
    fan: false,
    particles: 1000,
  },
  // Section 3.2: rectangular, about 250 ft by 80 ft, a 55 ft chimney on one side with an
  // induced-draught fan at its foot.
  zigzag: {
    plan: "rectangle",
    length: published(250, "section 3.2"),
    width: published(80, "section 3.2"),
    chimney: published(55, "section 3.2"),
    roofed: false,
    fan: true,
    particles: 500,
  },
  // Section 3.3 sizes the gas-fired Hoffman kiln (300-400 ft by 60 ft, roofed); section 4.4 says
  // the hybrid Hoffman kiln does not need a tall chimney but gives no sizes for it. The hall
  // takes the middle of the Hoffman range; its chimney height is drawn.
  hhk: {
    plan: "hall",
    length: published(350, "section 3.3"),
    width: published(60, "section 3.3"),
    chimney: drawn(18),
    roofed: true,
    fan: true,
    particles: 175,
  },
  // No source at hand sizes a tunnel kiln in Bangladesh: every size is drawn.
  tunnel: {
    plan: "tunnel",
    length: drawn(110),
    width: drawn(14),
    chimney: drawn(20),
    roofed: true,
    fan: true,
    particles: 100,
  },
};

/** How dark the drawn smoke is, 0 (white) to 1 (black), ordered by the published particles. */
export function smokeDarkness(kiln: Kiln): number {
  const most = LAYOUT.fck.particles;
  return Math.min(1, Math.max(0, LAYOUT[kiln].particles / most)) * 0.85;
}

/**
 * How much smoke is drawn for a kiln's simulated emission, 0 to 1. The scale is logarithmic so a
 * tunnel kiln firing 30 million bricks still differs from a zig-zag firing 4 million without
 * filling the sky. It sets only how much is drawn; nothing about where the smoke goes is modelled.
 */
export function plumeAmount(tonnesCo2e: number): number {
  if (!Number.isFinite(tonnesCo2e) || tonnesCo2e <= 0) return 0;
  // 10 t gives a wisp; 20,000 t a full plume.
  const t = (Math.log10(tonnesCo2e) - 1) / (Math.log10(20_000) - 1);
  return Math.min(1, Math.max(0.04, t));
}

/** Rows of green bricks drying in the yard: more for more bricks, drawn, not counted. */
export function dryingRows(bricks: number): number {
  if (!Number.isFinite(bricks) || bricks <= 0) return 0;
  return Math.round(Math.min(24, Math.max(2, 4 + Math.log2(bricks / 1_000_000) * 4)));
}

/** The figure as a short label: "55 ft (16.8 m)", or "drawn". */
export function sizeText(size: Size): string {
  if (size.feet === null) return "drawn";
  return `${size.feet.toLocaleString("en")} ft (${size.metres.toFixed(1)} m)`;
}

/** Tonnes of fuel a year from the energy burned and the fuel's net calorific value (GJ a tonne). */
export function fuelTonnes(gigajoules: number, gjPerTonne: number): number {
  if (!Number.isFinite(gigajoules) || !Number.isFinite(gjPerTonne) || gjPerTonne <= 0) return 0;
  return Math.max(0, gigajoules / gjPerTonne);
}
