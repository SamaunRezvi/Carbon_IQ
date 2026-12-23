import data from "../data/cyclones.json";

export interface Storm {
  readonly year: number;
  readonly name: string;
}

export interface SiteStorms {
  readonly site: string;
  /** Storms whose reported gale-force (34 knot) wind radius reached the site centre. */
  readonly gale: readonly Storm[];
  /** Storms whose reported hurricane-force (64 knot) wind radius reached the site centre. */
  readonly hurricane: readonly Storm[];
  /** Years per gale-force storm over the record, or null when none reached the site. */
  readonly galeEvery: number | null;
}

export const STORM_SOURCE = data.source;
export const STORM_YEARS = { first: data.first, last: data.last, span: data.last - data.first + 1 };

/** Storm exposure of each surveyed site, from the wind radii in the best-track record. */
export function siteStorms(): SiteStorms[] {
  return data.sites.map((s) => ({
    site: s.site,
    gale: s.gale,
    hurricane: s.hurricane,
    galeEvery: s.gale.length === 0 ? null : STORM_YEARS.span / s.gale.length,
  }));
}
