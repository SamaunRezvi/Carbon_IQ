/**
 * Tree biomass and carbon as Uddin, Abdul Aziz and Lovelock (2023) worked them out for these
 * same plots (section 2.3 and Supporting Table S1). Pure functions, so the 3D scene, the pages
 * and the assistant all use one copy.
 */

export const BIOMASS_PAPER = {
  citation:
    "Uddin, Abdul Aziz and Lovelock (2023), Importance of mangrove plantations for climate change mitigation in Bangladesh, Global Change Biology 29: 3331-3346, section 2.3 and Supporting Table S1",
  licence: "CC BY 4.0",
  url: "https://doi.org/10.1111/gcb.16674",
} as const;

/** Site average wood density in g cm-3 the paper used for every species (Kauffman and Donato 2012, Table 5). */
export const WOOD_DENSITY = 0.752;
/** Share of biomass that is carbon: stems 0.50, roots 0.39 (Kauffman and Donato 2012, pages 21 and 26). */
export const CARBON_FRACTION = { stem: 0.5, root: 0.39 } as const;
/** Radius in m of the circle trees (diameter 10 cm and up) and saplings were measured in. */
export const PLOT_RADIUS = { tree: 10, sapling: 3 } as const;

export type Equation = "mahmood-apetala" | "chave-mangrove";

export const EQUATIONS = {
  "mahmood-apetala": {
    name: "Mahmood et al. (2019), planted Sonneratia apetala",
    form: "ln(AGB) = -1.7608 + 2.0077 ln(D) + 0.2981 ln(H)",
    range: "D 3 to 43 cm, H 3 to 26 m",
  },
  "chave-mangrove": {
    name: "Chave et al. (2005), mangrove model",
    form: "AGB = rho exp(-1.349 + 1.980 ln(D) + 0.207 ln(D)^2 - 0.0281 ln(D)^3)",
    range: "no range given in Table S1",
  },
} as const satisfies Record<Equation, { name: string; form: string; range: string }>;

export const ROOT_EQUATION = {
  name: "Komiyama et al. (2008)",
  form: "BGB = 0.199 rho^0.899 D^2.22",
} as const;

export interface TreeInput {
  readonly species: string;
  /** Diameter at breast height in cm. */
  readonly dbh: number;
  /** Height in m. */
  readonly height: number;
}

export interface TreeBiomass {
  readonly equation: Equation;
  /** Above-ground biomass in kg. */
  readonly agb: number;
  /** Below-ground biomass in kg. */
  readonly bgb: number;
  /** Carbon in kg: stems at 0.50 and roots at 0.39. */
  readonly carbon: number;
  /** The tree lies outside the diameter or height range the equation was fitted on. */
  readonly outsideRange: boolean;
  /** Lowest and highest carbon in kg across the equations of Table S1 that apply, this one included. */
  readonly spread: readonly [number, number];
}

const isApetala = (species: string): boolean => species.trim() === "Sonneratia apetala";

/** Above-ground biomass in kg, Mahmood et al. (2019) for planted S. apetala. */
export function agbMahmoodApetala(dbh: number, height: number): number {
  return Math.exp(-1.7608 + 2.0077 * Math.log(dbh) + 0.2981 * Math.log(height));
}

/** Above-ground biomass in kg, Chave et al. (2005) mangrove model from diameter and wood density. */
export function agbChaveMangrove(dbh: number, rho = WOOD_DENSITY): number {
  const l = Math.log(dbh);
  return rho * Math.exp(-1.349 + 1.98 * l + 0.207 * l * l - 0.0281 * l * l * l);
}

/** Above-ground biomass in kg, Komiyama et al. (2005), from diameter and wood density. */
export function agbKomiyama(dbh: number, rho = WOOD_DENSITY): number {
  return 0.251 * rho * dbh ** 2.46;
}

/** Above-ground biomass in kg, Chave et al. (2005) from diameter, height and wood density. */
export function agbChaveHeight(dbh: number, height: number, rho = WOOD_DENSITY): number {
  return 0.0509 * rho * dbh * dbh * height;
}

/** Below-ground biomass in kg, Komiyama et al. (2008). */
export function bgbKomiyama(dbh: number, rho = WOOD_DENSITY): number {
  return 0.199 * rho ** 0.899 * dbh ** 2.22;
}

const carbonOf = (agb: number, bgb: number): number =>
  CARBON_FRACTION.stem * agb + CARBON_FRACTION.root * bgb;

/** Biomass and carbon of one measured stem, with the equation the paper used for its species. */
export function treeBiomass(tree: TreeInput): TreeBiomass {
  const apetala = isApetala(tree.species);
  const equation: Equation = apetala ? "mahmood-apetala" : "chave-mangrove";
  const agb = apetala ? agbMahmoodApetala(tree.dbh, tree.height) : agbChaveMangrove(tree.dbh);
  const bgb = bgbKomiyama(tree.dbh);
  const outsideRange =
    apetala && (tree.dbh < 3 || tree.dbh > 43 || tree.height < 3 || tree.height > 26);
  // Equation 1 of Table S1 needs each species' own wood density, which the data lack, so it is
  // left out of the spread.
  const others = [agbChaveMangrove(tree.dbh), agbKomiyama(tree.dbh)];
  others.push(agbChaveHeight(tree.dbh, tree.height));
  if (apetala) others.push(agbMahmoodApetala(tree.dbh, tree.height));
  const carbons = others.map((a) => carbonOf(a, bgb));
  return {
    equation,
    agb,
    bgb,
    carbon: carbonOf(agb, bgb),
    outsideRange,
    spread: [Math.min(...carbons), Math.max(...carbons)],
  };
}

export interface StandBiomass {
  /** Mg per hectare. */
  readonly agb: number;
  readonly bgb: number;
  readonly carbon: number;
  /** Lowest and highest Mg C per hectare across the equations of Table S1 that apply. */
  readonly spread: readonly [number, number];
  readonly stems: number;
  readonly outsideRange: number;
}

/** Sums stems measured in a circle of the given radius (m) to Mg per hectare. */
export function perHectare(stems: readonly TreeInput[], radius: number): StandBiomass {
  const area = Math.PI * radius * radius;
  // kg per m2 times 10 is Mg per hectare.
  const scale = 10 / area;
  let agb = 0;
  let bgb = 0;
  let carbon = 0;
  let low = 0;
  let high = 0;
  let outsideRange = 0;
  for (const s of stems) {
    const b = treeBiomass(s);
    agb += b.agb;
    bgb += b.bgb;
    carbon += b.carbon;
    low += b.spread[0];
    high += b.spread[1];
    if (b.outsideRange) outsideRange += 1;
  }
  return {
    agb: agb * scale,
    bgb: bgb * scale,
    carbon: carbon * scale,
    spread: [low * scale, high * scale],
    stems: stems.length,
    outsideRange,
  };
}

export interface PlotBiomass {
  readonly trees: StandBiomass;
  readonly saplings: StandBiomass;
  /** Trees and saplings together, Mg C per hectare. */
  readonly carbon: number;
  readonly spread: readonly [number, number];
}

/** Biomass carbon of a surveyed subplot: trees in the 10 m circle, saplings in the 3 m circle. */
export function plotBiomass(
  trees: readonly TreeInput[],
  saplings: readonly TreeInput[],
): PlotBiomass {
  const t = perHectare(trees, PLOT_RADIUS.tree);
  const s = perHectare(saplings, PLOT_RADIUS.sapling);
  return {
    trees: t,
    saplings: s,
    carbon: t.carbon + s.carbon,
    spread: [t.spread[0] + s.spread[0], t.spread[1] + s.spread[1]],
  };
}
