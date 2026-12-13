// Light sand for loose soil to dark brown for dense soil, in equal steps of lightness.
const LIGHT = [222, 200, 160] as const;
const DARK = [92, 62, 38] as const;

/** Colour of a layer by its bulk density, on one scale shared by every plot. */
export function shadeRgb(
  bulkDensity: number,
  [low, high]: readonly [number, number],
): readonly [number, number, number] {
  const t = Math.min(1, Math.max(0, (bulkDensity - low) / (high - low)));
  const mix = (i: 0 | 1 | 2): number => Math.round(LIGHT[i] + (DARK[i] - LIGHT[i]) * t);
  return [mix(0), mix(1), mix(2)];
}

export function shade(bulkDensity: number, range: readonly [number, number]): string {
  return `rgb(${shadeRgb(bulkDensity, range).join(" ")})`;
}
