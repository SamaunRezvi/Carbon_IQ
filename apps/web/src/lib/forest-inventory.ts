/**
 * Figures from the national report of the Bangladesh Forest Inventory, used to put the plot data
 * next to the country's own estimates. The inventory measured different plots in 2016 to 2019
 * with its own choice of equations and wood densities, so this is a check of scale, not a
 * plot-by-plot validation.
 */

export const FOREST_INVENTORY = {
  citation:
    "GoB (2020), Tree and Forest Resources of Bangladesh: Report on the Bangladesh Forest Inventory, Forest Department, Ministry of Environment, Forest and Climate Change, ISBN 978-984-34-7255-7",
  short: "Bangladesh Forest Inventory 2019",
  url: "https://bfis.bforest.gov.bd/bfi/bfi-data/",
} as const;

export type StandKind = "plantation" | "reference";

/** Plot ids starting with N are the Sundarbans reference sites; the rest are coastal plantations. */
export function standKind(plotId: string): StandKind {
  return plotId.startsWith("N") ? "reference" : "plantation";
}

export interface InventoryFigure {
  readonly label: string;
  /** Above-ground biomass, t ha-1 (the same as Mg ha-1). */
  readonly agb: number;
  /** Sampling error, plus or minus percent, where the report gives one. */
  readonly error?: number;
  readonly where: string;
}

/** Above-ground biomass the inventory reports for the land the plots stand on. */
export const INVENTORY_AGB: Record<StandKind, readonly InventoryFigure[]> = {
  plantation: [
    {
      label: "Mangrove Plantation, Coastal zone",
      agb: 74.76,
      where: "Table 5.11, p. 118",
    },
  ],
  reference: [
    {
      label: "Sundarbans zone",
      agb: 98.37,
      error: 8.18,
      where: "Table 5.10, p. 118",
    },
    {
      label: "Sundarban West Forest Division",
      agb: 80.56,
      where: "Appendix 5.2.4, p. 141",
    },
    {
      label: "Sundarban East Forest Division",
      agb: 119.69,
      where: "Appendix 5.2.4, p. 141",
    },
  ],
};

/**
 * Mean above-ground biomass (trees and saplings, t ha-1) over every subplot of the published
 * plot data, with the same equations as the rest of the page. A test recomputes these from the
 * data, so they cannot drift from it.
 */
export const DATASET_AGB: Record<StandKind, { readonly mean: number; readonly subplots: number }> =
  {
    plantation: { mean: 79.2, subplots: 199 },
    reference: { mean: 77.6, subplots: 45 },
  };

/**
 * The same means with the Sundarbans species equations in place of the twin's, keeping the twin's
 * equation only for genera the species record does not cover. A test recomputes these too.
 */
export const DATASET_AGB_SPECIES: Record<StandKind, number> = {
  plantation: 78.3,
  reference: 70.1,
};
