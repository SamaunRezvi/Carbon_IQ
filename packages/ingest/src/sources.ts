/** Provenance of the mangrove dataset. Checksums are the ones Figshare publishes for each file. */
export const MANGROVE_SOURCE = {
  title: "Vegetation and soil data: mangrove plantations in Bangladesh",
  attribution: "Mohammad Main Uddin and Catherine Lovelock. Figshare, 2023.",
  licence: "CC BY 4.0",
  url: "https://doi.org/10.6084/m9.figshare.22226563",
  version: "figshare v1",
  description:
    "Tree surveys and soil cores of eight plantation sites (stand ages 10 to 42 years) and a Sundarbans reference site. Tree, sapling and soil files.",
} as const;

export const MANGROVE_FILES = [
  {
    name: "plantations_trees_raw_data.xlsx",
    stand: "plantation",
    md5: "f4e43220d168228e7d5235090d7e5c4f",
  },
  {
    name: "reference_sites_trees_raw_data.xlsx",
    stand: "reference",
    md5: "c1c2f649eea5706feaf5623498dfa3ed",
  },
] as const;

/** Saplings are surveyed separately from trees. They are drawn in the plot twin, not modelled. */
export const SAPLING_FILES = [
  { name: "plantations_saplings_raw_data.xlsx", md5: "977cc0f035f52337b7fee7cb70c87c45" },
  { name: "reference_sites_saplings_raw_data.xlsx", md5: "dc270dfffb0f9fc24f0fc01a477ddcef" },
] as const;

export const STRUCTURE_INDEX = {
  variable: "stand_structure_index",
  unit: "cm2 m",
  method: "Sum of DBH squared times height over the measured trees in the subplot",
} as const;

/** Soil cores, five depth layers per subplot. Same Figshare record as the tree files. */
export const SOIL_FILES = [
  {
    name: "plantations_soil_raw_data.xlsx",
    stand: "plantation",
    md5: "33cd0f5ff3fdc012c857baf606566e62",
  },
  {
    name: "reference_sites_soil_raw_data.xlsx",
    stand: "reference",
    md5: "aefd7ec83d9e3c3d2d4a78712f040c12",
  },
] as const;
