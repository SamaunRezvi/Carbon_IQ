import type { Placement, PlacementReason } from "@/lib/twin/placement";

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

/** Where a plot is shown when its tidal position moved it off its GPS point. */
const MOVED: Readonly<Record<PlacementReason, string>> = {
  seaside: "beside open water, as a seaside plot stands",
  middle: "deep inside the forest, as a middle plot stands",
  landward: "at the forest edge facing fields and villages, as a landward plot stands",
  "landward-inland":
    "at the edge of the forest furthest from open water, as a landward plot stands",
};

/**
 * What the scene shows around a plot whose site has a map: the ground comes from the map, at the
 * plot's surveyed position or at the nearest place that fits its tidal position, and the level
 * inside the plot from its tidal position.
 */
export function mappedSettingOf(
  position: string | null,
  dates: readonly string[],
  placement: Placement | null = null,
): string {
  const when = dates.length === 0 ? "" : ` of ${dates.join(" and ")}`;
  const level = position === null ? "a middle plot" : `a ${position.toLowerCase()} plot`;
  const reason = placement?.reason ?? null;
  const where =
    placement === null || reason === null || placement.moved === 0
      ? "at the plot's surveyed position"
      : `${placement.moved.toLocaleString("en")} m from the plot's surveyed position, ${MOVED[reason]}: at its GPS point the 2021 map does not show that setting`;
  return `Around the plot: water, mud, mangroves, fields and villages where the maps of this place put them (ESA WorldCover 2021 land cover and a Sentinel-2 image${when}), ${where}, with north to the top. The plot itself sits at the level of ${level}; the trees on the map, the palms of its villages and the tong ghor (huts on stilts) in the forest are drawn.`;
}
