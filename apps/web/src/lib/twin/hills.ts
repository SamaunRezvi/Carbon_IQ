import * as THREE from "three";
import { fbm } from "./noise";

/**
 * Hills on the horizon, for sites that have them in view: the Sitakunda and Mirsharai ranges east
 * of the Chattogram coast, and the hills of Moheshkhali island. They lie kilometres beyond the
 * site's map, so they are drawn as ridgelines at a fixed radius, sized to the angle a range of
 * that height and distance makes above the horizon, and faded into the haze. Their outline is
 * drawn, not taken from a terrain model.
 */

export interface HillOptions {
  /** Scene angle of the middle of the range, in radians. */
  readonly angle: number;
  /** Width of the range along the horizon, in radians. */
  readonly spread: number;
  /** Real distance and height of the range, in metres. */
  readonly distance: number;
  readonly height: number;
  /** Radius the ridgelines are drawn at. */
  readonly radius: number;
  readonly haze: THREE.Color;
  readonly seed: number;
}

/** One ridgeline as a strip from below the horizon up to its crest. */
function ridge(o: HillOptions, radius: number, rise: number, hazeShare: number, seed: number) {
  const columns = 220;
  const positions: number[] = [];
  const colours: number[] = [];
  const green = new THREE.Color("#3f5a3a");
  const top = green.clone().lerp(o.haze, hazeShare);
  const foot = o.haze.clone();
  const peak = radius * rise;
  for (let i = 0; i <= columns; i += 1) {
    const u = i / columns;
    const a = o.angle + (u - 0.5) * o.spread;
    // Ranges rise from the plain at their ends, with peaks and saddles along the crest.
    const ends = Math.pow(Math.sin(Math.PI * u), 0.45);
    const n = fbm(u * 7 + seed, seed * 0.37, 4, seed);
    const crest = 1 - Math.abs(fbm(u * 3.2 + seed * 1.7, 2.3, 3, seed + 5) * 2 - 1);
    const h = peak * ends * (0.35 + 0.4 * n + 0.35 * crest);
    const x = Math.cos(a) * radius;
    const z = Math.sin(a) * radius;
    positions.push(x, -6, z, x, h * 0.45, z, x, h, z);
    colours.push(foot.r, foot.g, foot.b);
    const mid = foot.clone().lerp(top, 0.55);
    colours.push(mid.r, mid.g, mid.b, top.r, top.g, top.b);
  }
  const index: number[] = [];
  for (let i = 0; i < columns; i += 1) {
    for (let k = 0; k < 2; k += 1) {
      const a = i * 3 + k;
      const b = a + 3;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  return g;
}

export function hills(o: HillOptions): { group: THREE.Group; disposables: { dispose(): void }[] } {
  // The angle the range makes above the horizon, kept at the drawn radius.
  const rise = o.height / o.distance;
  const material = new THREE.MeshBasicMaterial({
    vertexColors: true,
    fog: false,
    side: THREE.DoubleSide,
  });
  const back = ridge(o, o.radius * 1.12, rise * 1.05, 0.78, o.seed + 11);
  const front = ridge(o, o.radius, rise * 0.72, 0.6, o.seed + 3);
  const group = new THREE.Group();
  for (const g of [back, front]) {
    const mesh = new THREE.Mesh(g, material);
    mesh.frustumCulled = false;
    group.add(mesh);
  }
  return { group, disposables: [back, front, material] };
}
