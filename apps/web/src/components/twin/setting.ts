import type { Tr } from "@/lib/messages/workspace";
import type { Placement, PlacementReason } from "@/lib/twin/placement";

const plain: Tr = (english, values) =>
  values === undefined
    ? english
    : english.replace(/\{(\w+)\}/g, (whole, key: string) => String(values[key] ?? whole));

/**
 * What the scene draws around a plot for each recorded tidal position. The words here must
 * match the terrain in lib/twin/scene.ts.
 */
export function settingOf(position: string | null, tr: Tr = plain): string {
  if (position === "Seaside")
    return tr(
      "Seaside: the plot is drawn at the forest edge, with bare mud and then open water a few metres beyond.",
    );
  if (position === "Landward")
    return tr(
      "Landward: the plot is drawn on higher, drier ground, with the embankment and fields behind it and the sea far off.",
    );
  if (position === "Middle")
    return tr(
      "Middle: the plot is drawn inside the forest, with a tidal creek behind it and the sea further off.",
    );
  return tr(
    "No tidal position is recorded, so the plot is drawn as a middle plot: inside the forest, with a tidal creek behind it.",
  );
}

/** Where a plot is shown when its tidal position moved it off its GPS point. */
const MOVED: Readonly<Record<PlacementReason, string>> = {
  seaside: "beside open water, as a seaside plot stands",
  middle: "deep inside the forest, as a middle plot stands",
  landward: "at the forest edge facing fields and villages, as a landward plot stands",
  "landward-inland":
    "at the edge of the forest furthest from open water, as a landward plot stands",
};

const LEVEL: Readonly<Record<string, string>> = {
  Seaside: "a seaside plot",
  Middle: "a middle plot",
  Landward: "a landward plot",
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
  tr: Tr = plain,
): string {
  const when = dates.length === 0 ? "" : tr(" of {dates}", { dates: dates.join(tr(" and ")) });
  const level = tr(LEVEL[position ?? "Middle"] ?? "a middle plot");
  const reason = placement?.reason ?? null;
  const where =
    placement === null || reason === null || placement.moved === 0
      ? tr("at the plot's surveyed position")
      : tr(
          "{m} m from the plot's surveyed position, {why}: at its GPS point the 2021 map does not show that setting",
          { m: placement.moved.toLocaleString("en"), why: tr(MOVED[reason]) },
        );
  return tr(
    "Around the plot: water, mud, mangroves, fields and villages where the maps of this place put them (ESA WorldCover 2021 land cover and a Sentinel-2 image{when}), {where}, with north to the top. The plot itself sits at the level of {level}; the trees on the map, the palms of its villages and the tong ghor (huts on stilts) in the forest are drawn.",
    { when, where, level },
  );
}
