/**
 * What the scene draws around a plot for each recorded tidal position. The words here must
 * match the terrain in lib/twin/scene.ts.
 */
export function settingOf(position: string | null): string {
  if (position === "Seaside")
    return "Seaside: the plot is drawn at the forest edge, with bare mud and then open water a few metres beyond.";
  if (position === "Landward")
    return "Landward: the plot is drawn on higher, drier ground, with the embankment and fields behind it and the sea far off.";
  if (position === "Middle")
    return "Middle: the plot is drawn inside the forest, with a tidal creek behind it and the sea further off.";
  return "No tidal position is recorded, so the plot is drawn as a middle plot: inside the forest, with a tidal creek behind it.";
}

/**
 * What the scene shows around a plot whose site has a map: the ground comes from the map at the
 * plot's surveyed position, the level inside the plot from its tidal position.
 */
export function mappedSettingOf(position: string | null, dates: readonly string[]): string {
  const when = dates.length === 0 ? "" : ` of ${dates.join(" and ")}`;
  const level = position === null ? "a middle plot" : `a ${position.toLowerCase()} plot`;
  return `Around the plot: water, mud, mangroves, fields and villages where the maps of this place put them (ESA WorldCover 2021 land cover and a Sentinel-2 image${when}), at the plot's surveyed position, with north to the top. The plot itself sits at the level of ${level}; the trees on the map, and the houses and palms of its villages, are drawn.`;
}
