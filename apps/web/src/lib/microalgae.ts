import { CO2_PER_C } from "./prototype-credit";

/**
 * Carbon dioxide taken up by a microalgae culture, from a mass balance on what was grown:
 * dry biomass x its carbon fraction x 44/12. Every input is entered by the person; nothing here
 * is a default for any species or system. The carbon fraction should come from an elemental
 * analysis of the dry biomass, because the shortcut of a fixed ratio is wrong when the biomass
 * holds less carbon than assumed.
 */
export interface Culture {
  /** Culture volume, litres. */
  readonly litres: number;
  /** Days the culture ran. */
  readonly days: number;
  /** Dry biomass made per litre per day, grams. */
  readonly productivity: number;
  /** Carbon share of the dry biomass, 0 to 1, from elemental analysis. */
  readonly carbonFraction: number;
  /** CO2 fed to the culture over the whole run, grams. Optional. */
  readonly co2Fed: number | null;
}

export interface Fixation {
  readonly biomassGrams: number;
  readonly carbonGrams: number;
  readonly co2Grams: number;
  /** Share of the CO2 fed that ended up in biomass, or null when none was entered. */
  readonly captured: number | null;
  /** The same culture under the shortcut of 1.88 g CO2 per g of dry biomass. */
  readonly shortcutCo2Grams: number;
}

/** The shortcut used in some papers: 1 kg of biomass takes up about 1.88 kg of CO2. */
export const SHORTCUT = 1.88;

export function fixation(c: Culture): Fixation | null {
  const finite = [c.litres, c.days, c.productivity, c.carbonFraction].every(Number.isFinite);
  if (!finite || c.litres <= 0 || c.days <= 0 || c.productivity <= 0) return null;
  if (c.carbonFraction <= 0 || c.carbonFraction > 1) return null;
  const biomassGrams = c.litres * c.days * c.productivity;
  const carbonGrams = biomassGrams * c.carbonFraction;
  const co2Grams = carbonGrams * CO2_PER_C;
  const fed = c.co2Fed !== null && Number.isFinite(c.co2Fed) && c.co2Fed > 0 ? c.co2Fed : null;
  return {
    biomassGrams,
    carbonGrams,
    co2Grams,
    captured: fed === null ? null : co2Grams / fed,
    shortcutCo2Grams: biomassGrams * SHORTCUT,
  };
}
