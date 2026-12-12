import * as THREE from "three";
import type { Piece } from "./assets";
import { between, rng } from "./random";
import { fadeEdgeOn, shadeFoliage } from "./coverage";

/**
 * Everything around the measured trees that makes the place read as a forest: a band of stand
 * beyond the context trees, ferns, grass on the creek banks and fallen wood. All of it is drawn.
 */

interface Disposable {
  dispose(): void;
}

export interface Built {
  readonly group: THREE.Group;
  readonly disposables: Disposable[];
}

export interface BandOptions {
  /** Heights of trees measured at this site, in metres. The band draws from these. */
  readonly heights: readonly number[];
  readonly inner: number;
  readonly outer: number;
  readonly count: number;
  readonly seed: number;
  readonly water: number;
  readonly groundAt: (x: number, z: number) => number;
  /** Where a mangrove can stand; the band leaves out open water, the embankment and fields. */
  readonly grows: (x: number, z: number) => boolean;
  readonly leafTexture: THREE.Texture;
  readonly bark: { readonly map: THREE.Texture; readonly normal: THREE.Texture };
  /** Least distance between stems, in metres. */
  readonly spacing?: number;
  /** Leaf sprays per crown. */
  readonly cards?: number;
  /** Tint of the crowns, sRGB. */
  readonly crown?: string;
}

const FACE = new THREE.Vector3(0, 0, 1);

/** Spreads points over a ring with a minimum spacing, skipping water. */
function scatter(
  count: number,
  inner: number,
  outer: number,
  spacing: number,
  r: () => number,
  keep: (x: number, z: number) => boolean,
): THREE.Vector2[] {
  const cell = spacing;
  const grid = new Map<string, THREE.Vector2[]>();
  const key = (x: number, z: number): string =>
    `${String(Math.floor(x / cell))},${String(Math.floor(z / cell))}`;
  const out: THREE.Vector2[] = [];
  for (let tries = 0; tries < count * 12 && out.length < count; tries += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = Math.sqrt(between(r, inner * inner, outer * outer));
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!keep(x, z)) continue;
    let clear = true;
    const cx = Math.floor(x / cell);
    const cz = Math.floor(z / cell);
    for (let i = -1; i <= 1 && clear; i += 1) {
      for (let j = -1; j <= 1 && clear; j += 1) {
        for (const p of grid.get(`${String(cx + i)},${String(cz + j)}`) ?? []) {
          if (Math.hypot(p.x - x, p.y - z) < spacing) {
            clear = false;
            break;
          }
        }
      }
    }
    if (!clear) continue;
    const p = new THREE.Vector2(x, z);
    out.push(p);
    const k = key(x, z);
    grid.set(k, [...(grid.get(k) ?? []), p]);
  }
  return out;
}

/**
 * The stand continuing beyond the context trees, so the plot sits inside a forest rather than on
 * an open flat. Heights are drawn from the trees measured at this site; positions and crowns are
 * drawn. Crown cards are lit as rounded crowns, like the measured trees.
 */
export function forestBand(o: BandOptions): Built {
  const r = rng(o.seed);
  const group = new THREE.Group();
  const spots = scatter(o.count, o.inner, o.outer, o.spacing ?? 4.2, r, o.grows);
  const heights = o.heights.length > 0 ? o.heights : [8];
  const cardsPer = o.cards ?? 28;

  const trunkGeometry = new THREE.CylinderGeometry(0.55, 1, 1, 7, 1, true);
  trunkGeometry.translate(0, 0.5, 0);
  const trunkMaterial = new THREE.MeshStandardMaterial({
    map: o.bark.map,
    normalMap: o.bark.normal,
    color: "#a89c8a",
    roughness: 1,
  });
  const trunks = new THREE.InstancedMesh(trunkGeometry, trunkMaterial, spots.length);

  const cardGeometry = new THREE.PlaneGeometry(1, 1);
  const total = spots.length * cardsPer;
  const crowns = new Float32Array(total * 3);
  const material = new THREE.MeshStandardMaterial({
    map: o.leafTexture,
    color: o.crown ?? "#c9d6b4",
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.75,
    envMapIntensity: 0.12,
    emissive: new THREE.Color("#5c7a40").multiplyScalar(0.2),
    emissiveMap: o.leafTexture,
  });
  material.onBeforeCompile = (shader) => {
    shadeFoliage(shader);
    fadeEdgeOn(shader);
    shader.vertexShader = `attribute vec3 aCrown;\n${shader.vertexShader}`.replace(
      "#include <beginnormal_vertex>",
      `vec3 outward = normalize(instanceMatrix[3].xyz - aCrown + vec3(0.0, 0.5, 0.0));
      vec3 objectNormal = normalize(transpose(mat3(instanceMatrix)) * mix(outward, normal, 0.2));`,
    );
  };
  const cards = new THREE.InstancedMesh(cardGeometry, material, total);
  const tint = new THREE.Color();
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const axis = new THREE.Vector3();
  const facing = new THREE.Vector3();
  const roll = new THREE.Quaternion();
  let n = 0;
  spots.forEach((p, i) => {
    const h = (heights[Math.floor(r() * heights.length)] ?? 8) * between(r, 0.85, 1.15);
    const y = o.groundAt(p.x, p.y);
    const stem = Math.max(h * 0.011, 0.07);
    m.compose(
      new THREE.Vector3(p.x, y - 0.2, p.y),
      q.setFromAxisAngle(axis.set(r() - 0.5, 0, r() - 0.5).normalize(), between(r, 0, 0.05)),
      new THREE.Vector3(stem, h * 0.82, stem),
    );
    trunks.setMatrixAt(i, m);

    // Plantation crowns close over the spacing between stems, as a broad, deep dome that reads
    // as a full crown from the side as well as from above.
    const crownR = Math.max(h * 0.27, 1.8);
    const centre = new THREE.Vector3(p.x, y + h * 0.7, p.y);
    const green = between(r, 0.8, 1.12);
    const warm = between(r, 0.94, 1.06);
    for (let c = 0; c < cardsPer; c += 1) {
      const a = between(r, 0, Math.PI * 2);
      const e = between(r, -0.7, 1);
      // Most sprays sit near the surface of the crown, where the light is.
      const d = Math.pow(r(), 0.3);
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const at = new THREE.Vector3(
        centre.x + out.x * crownR * d * Math.sqrt(1 - e * e * 0.6),
        centre.y + e * crownR * 0.8 * d,
        centre.z + out.z * crownR * d * Math.sqrt(1 - e * e * 0.6),
      );
      const size = crownR * between(r, 0.55, 0.85);
      // Sprays face every way between the sky and the side, so the crown shows leaf surfaces from
      // above and from the side, and cards seen edge-on fade out in the shader.
      facing
        .set(0, between(r, 0.1, 1), 0)
        .addScaledVector(out, between(r, 0.4, 1))
        .add(axis.set(between(r, -0.5, 0.5), between(r, -0.2, 0.2), between(r, -0.5, 0.5)))
        .normalize();
      q.setFromUnitVectors(FACE, facing).multiply(
        roll.setFromAxisAngle(FACE, between(r, 0, Math.PI * 2)),
      );
      m.compose(at, q, new THREE.Vector3(size, size, size));
      cards.setMatrixAt(n, m);
      crowns.set([centre.x, centre.y, centre.z], n * 3);
      const light = (0.6 + 0.4 * d) * green;
      tint.setRGB(light * warm, light, light * (2 - warm) * 0.95);
      cards.setColorAt(n, tint);
      n += 1;
    }
  });
  cardGeometry.setAttribute("aCrown", new THREE.InstancedBufferAttribute(crowns, 3));
  trunks.receiveShadow = true;
  cards.receiveShadow = true;
  group.add(trunks, cards);
  return {
    group,
    disposables: [trunkGeometry, trunkMaterial, cardGeometry, material, trunks, cards],
  };
}

export interface GroundOptions {
  readonly fern: readonly Piece[];
  readonly grass: readonly Piece[];
  readonly deadwood: readonly Piece[];
  readonly seed: number;
  readonly water: number;
  readonly ring: number;
  readonly reach: number;
  readonly light: boolean;
  /** Stems to keep clear of, in plan. */
  readonly stems: readonly THREE.Vector2[];
  readonly groundAt: (x: number, z: number) => number;
  /** Grass cover of the embankment and fields, 0 to 1. */
  readonly grassy: (x: number, z: number) => number;
  /** Grass and algae cover of the flats between the trees, 0 to 1, where the site has one. */
  readonly turf?: (x: number, z: number) => number;
  /** Share of the default count of grass tufts. */
  readonly tufts?: number;
}

/**
 * Leather fern on the higher mud, grass tufts on the creek banks and fallen branches, from
 * scanned models. None of this was surveyed.
 */
export function groundLayer(o: GroundOptions): Built {
  const r = rng(o.seed);
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const clearOfStems = (x: number, z: number, gap: number): boolean =>
    o.stems.every((s) => Math.hypot(s.x - x, s.y - z) > gap);

  const place = (
    pieces: readonly Piece[],
    spots: readonly THREE.Vector2[],
    scale: readonly [number, number],
    tilt: number,
    shadows: boolean,
  ): void => {
    if (pieces.length === 0) return;
    const buckets = pieces.map(() => [] as THREE.Matrix4[]);
    for (const p of spots) {
      const y = o.groundAt(p.x, p.y);
      const s = between(r, scale[0], scale[1]);
      const q = new THREE.Quaternion()
        .setFromAxisAngle(new THREE.Vector3(0, 1, 0), between(r, 0, Math.PI * 2))
        .multiply(
          new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(r() - 0.5, 0, r() - 0.5).normalize(),
            between(r, 0, tilt),
          ),
        );
      buckets[Math.floor(r() * pieces.length)]?.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(p.x, y - 0.01, p.y),
          q,
          new THREE.Vector3(s, s, s),
        ),
      );
    }
    pieces.forEach((piece, i) => {
      const list = buckets[i] ?? [];
      if (list.length === 0) return;
      const mesh = new THREE.InstancedMesh(piece.geometry, piece.material, list.length);
      list.forEach((mat, k) => {
        mesh.setMatrixAt(k, mat);
      });
      mesh.castShadow = shadows;
      mesh.receiveShadow = true;
      if (shadows && piece.material.alphaTest > 0) {
        const depth = new THREE.MeshDepthMaterial({
          depthPacking: THREE.RGBADepthPacking,
          map: piece.material.map,
          alphaTest: 0.5,
        });
        mesh.customDepthMaterial = depth;
        disposables.push(depth);
      }
      group.add(mesh);
      disposables.push(mesh);
    });
  };

  const lightFactor = o.light ? 0.5 : 1;
  place(
    o.fern,
    scatter(Math.round(70 * lightFactor), o.ring + 0.8, o.reach, 1.6, r, (x, z) => {
      const y = o.groundAt(x, z);
      return y > o.water + 0.25 && clearOfStems(x, z, 0.9);
    }),
    [2.2, 3.6],
    0.15,
    true,
  );
  place(
    o.grass,
    scatter(Math.round(520 * lightFactor * (o.tufts ?? 1)), 2, o.reach * 1.8, 0.45, r, (x, z) => {
      const y = o.groundAt(x, z);
      const bankside = y > o.water - 0.03 && y < o.water + 0.32;
      const flats = (o.turf?.(x, z) ?? 0) > 0.55;
      return (bankside || flats || o.grassy(x, z) > 0.5) && clearOfStems(x, z, 0.5);
    }),
    [1.4, 2.6],
    0.2,
    false,
  );
  place(
    o.deadwood,
    scatter(Math.round(36 * lightFactor), 1.5, o.reach, 2.2, r, (x, z) => {
      const y = o.groundAt(x, z);
      return y > o.water + 0.05 && clearOfStems(x, z, 0.7);
    }),
    [0.9, 1.7],
    0.12,
    true,
  );
  return { group, disposables };
}
