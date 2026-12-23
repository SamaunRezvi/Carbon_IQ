/**
 * Species equations for Sundarbans mangroves, fitted on trees that were cut and weighed, used here
 * only to check the equations the twin uses. Above-ground biomass in kg from diameter at breast
 * height D (cm) and height H (m).
 */

export const SPECIES_SOURCE = {
  citation:
    "Rahman, M. S. (2021), Sundarbans tree inventory data and allometry scripts, Zenodo, doi:10.5281/zenodo.5544398 (CC BY 4.0); harvested trees from Mahmood et al. (2019), Wetlands Ecology and Management 27: 553-569",
  url: "https://doi.org/10.5281/zenodo.5544398",
  licence: "CC BY 4.0",
} as const;

const ln = Math.log;
const byD = (a: number, b: number, c: number) => (d: number) => a * Math.exp(b + c * ln(d));
const byD2H = (a: number, b: number, c: number) => (d: number, h: number) =>
  a * Math.exp(b + c * ln(d * d * h));

/** Equations by genus, as written in the record's second script. */
const BY_GENUS: Record<string, (d: number, h: number) => number> = {
  Aglaia: byD(1.0055, -1.9066, 2.3784),
  Avicennia: byD(1.0265, -1.5554, 2.2069),
  Bruguiera: byD(1.0187, -1.4473, 2.287),
  Ceriops: (d) => (4.7 * (0.118 + 3.39 * d) ** 2.41) / 1000,
  Excoecaria: byD2H(1.0119, -2.5721, 0.8623),
  Heritiera: byD(1.0103, -1.9944, 2.4603),
  Lumnitzera: byD(1.009, -2.1151, 2.4187),
  Rhizophora: byD2H(1.0251, -2.3744, 0.8953),
  Sonneratia: byD2H(1.0134, -2.8869, 0.917),
  Xylocarpus: byD(1.02, -1.9174, 2.31),
};

/** Spellings found in the plot data that mean the same genus. */
const ALIASES: Record<string, string> = {
  Aglaila: "Aglaia",
  Avcennia: "Avicennia",
  Bruiguiera: "Bruguiera",
};

/** Species equation for this tree, or null when the record has none for its genus. */
export function speciesAgb(species: string, dbh: number, height: number): number | null {
  const genus = species.trim().split(" ")[0] ?? "";
  const fn = BY_GENUS[ALIASES[genus] ?? genus];
  return fn === undefined ? null : fn(dbh, height);
}

/**
 * How the twin's equations compare with trees that were cut and weighed (326 trees, 9 genera,
 * D 2.1 to 78 cm), and what the species equations give for 140 Sundarbans inventory plots in the
 * same record. Worked out once from the record's files, which are not kept in the repository.
 */
export const HARVEST_CHECK = {
  trees: 326,
  /** Sum of the twin's estimates over the sum of the weighed biomass. */
  twinOverWeighed: 1.249,
  apetalaTrees: 20,
  apetalaTwinOverWeighed: 1.04,
  /** The species equations on the 77 trees kept aside for validation, not used to fit them. */
  validationTrees: 77,
  speciesOverWeighed: 1.033,
  inventoryPlots: 140,
  /** Mean above-ground biomass of those plots with the species equations, t ha-1. */
  inventoryMeanAgb: 124.2,
} as const;
