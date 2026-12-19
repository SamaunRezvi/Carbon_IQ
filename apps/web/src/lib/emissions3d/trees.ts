import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm } from "../twin/noise";
import { between, rng } from "../twin/random";
import type { Form } from "../twin/species";
import { leafSpray } from "../twin/textures";
import { buildTree } from "../twin/tree";

/**
 * Broad shade trees and tall timber drawn with the same tree builder as the 3D twin: a tapered,
 * bending stem, branches that fork, and leaf sprays strung along the shoots. A few variants of
 * each kind are built once and placed many times, so a village of trees stays light to draw.
 * Every tree is drawn, not mapped.
 */

/** Mango, jackfruit and rain tree: a short stem and a wide, rounded crown. */
const BROAD: Form = {
  name: "Shade tree",
  crownStart: 0.28,
  crownWidth: 0.95,
  branchAngle: 58,
  branches: [6, 9],
  droop: 0.3,
  leafSize: 1.5,
  leafDensity: 1.25,
  leaf: "#8fb15c",
  leafShape: "broad",
  bark: "#8f8270",
  roots: "none",
  buttress: 0.2,
  gloss: 0.3,
  underside: 0.25,
  turning: { share: 0, colour: "#c9b24a" },
};

/** Eucalyptus and akashmoni: a long straight stem and a narrow, high crown. */
const TALL: Form = {
  name: "Planted timber",
  crownStart: 0.5,
  crownWidth: 0.3,
  branchAngle: 32,
  branches: [6, 9],
  droop: 0.2,
  leafSize: 1.25,
  leafDensity: 1.1,
  leaf: "#9db26e",
  leafShape: "narrow",
  bark: "#cfc7b8",
  roots: "none",
  buttress: 0,
  gloss: 0.25,
  underside: 0.3,
  turning: { share: 0, colour: "#c9b24a" },
};

export interface TreePlace {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly size: number;
}

export interface TreeStyle {
  readonly leaves: HTMLImageElement;
  readonly bark: { readonly map: THREE.Texture; readonly normal: THREE.Texture };
  readonly light: boolean;
  readonly far: boolean;
  readonly seed: number;
  readonly casts: boolean;
  /** Full branching for trees close to the camera. */
  readonly detail: "full" | "low";
  /** Turns a plain leaf material into the grove's wind and light shading. */
  readonly shade: (m: THREE.MeshStandardMaterial, key: string) => void;
}

interface Disposable {
  dispose(): void;
}

const FLAT = new THREE.Vector3(0, 1, 0);

/** A leaf spray folded along its middle with its tips curled down, as in the twin. */
function sprayCard(segments: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 1, segments, segments);
  const p = g.attributes.position;
  if (p !== undefined) {
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      const y = p.getY(i);
      p.setZ(i, (0.5 - Math.abs(x)) * 0.2 - (y + 0.5) * (y + 0.5) * 0.16);
    }
  }
  g.computeVertexNormals();
  return g;
}

interface Variant {
  readonly wood: THREE.BufferGeometry;
  readonly leaves: THREE.BufferGeometry;
  /** Where the crown is centred, in the variant's own space. */
  readonly crown: THREE.Vector3;
  readonly height: number;
}

function makeVariant(
  form: Form,
  height: number,
  dbh: number,
  seed: number,
  style: TreeStyle,
  every: number,
): Variant {
  const built = buildTree(form, height, dbh, seed, style.detail, () => 0, new THREE.Vector3());
  const card = sprayCard(style.far ? 1 : 2);
  const centre = new THREE.Vector3();
  const used = built.leaves.filter((_, i) => i % every === 0);
  for (const m of used) centre.add(new THREE.Vector3().setFromMatrixPosition(m));
  centre.divideScalar(Math.max(used.length, 1));
  let reach = 0.5;
  for (const m of used) {
    reach = Math.max(reach, new THREE.Vector3().setFromMatrixPosition(m).distanceTo(centre));
  }
  const r = rng(seed + 7);
  const parts: THREE.BufferGeometry[] = [];
  for (const m of used) {
    const g = card.clone();
    // Thinning the cards for a far tree is made up by growing the ones left.
    if (every > 1) g.scale(1.25, 1.25, 1.25);
    g.applyMatrix4(m);
    const at = new THREE.Vector3().setFromMatrixPosition(m);
    const outer = at.distanceTo(centre) / reach;
    // Light on a spray: more at the crown's surface and top, less deep inside, in clumps.
    const top = THREE.MathUtils.clamp((at.y - centre.y) / (reach * 1.2) + 0.5, 0, 1);
    const clump = 0.82 + 0.36 * fbm(at.x * 0.8, at.z * 0.8 + at.y * 0.4, 2, 29);
    const light =
      (0.38 + 0.4 * Math.min(outer * 1.2, 1) + 0.28 * top) * clump * between(r, 0.9, 1.08);
    const fresh = Math.max(0, outer - 0.75) * between(r, 0, 0.6);
    const count = g.getAttribute("position").count;
    const colours = new Float32Array(count * 3);
    for (let i = 0; i < count; i += 1) {
      colours[i * 3] = light * between(r, 0.96, 1.04) * (1 + fresh * 0.5);
      colours[i * 3 + 1] = light * (1 + fresh * 0.3);
      colours[i * 3 + 2] = light * 0.93;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    parts.push(g);
  }
  const leaves = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  card.dispose();
  return { wood: built.wood, leaves, crown: centre, height };
}

/**
 * Places the trees as instances of a few built variants. Returns the group to add to the scene.
 */
export function buildTrees(
  kind: "broad" | "tall",
  places: readonly TreePlace[],
  style: TreeStyle,
): { group: THREE.Group; dispose(): void } {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  if (places.length === 0) return { group, dispose: () => undefined };
  const form = kind === "broad" ? BROAD : TALL;
  const r = rng(style.seed + (kind === "broad" ? 11 : 23));
  const count = style.far ? 3 : style.light ? 4 : 6;
  const every = style.far || style.light ? 2 : 1;

  const texture = leafSpray(style.leaves, form.leafShape, style.far ? 1 : 2);
  const leafMaterial = new THREE.MeshStandardMaterial({
    map: texture,
    color: kind === "broad" ? "#e1e3a5" : "#c3cfab",
    vertexColors: true,
    alphaTest: 0.5,
    alphaToCoverage: true,
    side: THREE.DoubleSide,
    roughness: 0.72,
    envMapIntensity: 0.3,
    emissive: new THREE.Color("#4f6a35").multiplyScalar(0.16),
    emissiveMap: texture,
  });
  style.shade(leafMaterial, kind === "broad" ? "grove-broad" : "grove-narrow");
  const barkMap = style.bark.map;
  const woodMaterial = new THREE.MeshStandardMaterial({
    map: barkMap,
    normalMap: style.bark.normal,
    normalScale: new THREE.Vector2(1.2, 1.2),
    color: new THREE.Color(form.bark).lerp(new THREE.Color("#ffffff"), 0.4).multiplyScalar(0.9),
    roughness: 1,
    envMapIntensity: 0.4,
  });
  disposables.push(texture, leafMaterial, woodMaterial);

  const variants: Variant[] = [];
  for (let v = 0; v < count; v += 1) {
    const height = kind === "broad" ? between(r, 9, 12) : between(r, 16, 20);
    const dbh = height * (kind === "broad" ? 5.2 : 2.2);
    const variant = makeVariant(form, height, dbh, style.seed * 31 + v * 17 + 3, style, every);
    variants.push(variant);
    disposables.push(variant.wood, variant.leaves);
  }

  const used = variants.map(() => [] as TreePlace[]);
  for (const p of places) used[Math.floor(r() * variants.length)]?.push(p);

  const matrix = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const mid = new THREE.Vector3();
  const sizeVec = new THREE.Vector3();
  variants.forEach((variant, v) => {
    const list = used[v] ?? [];
    if (list.length === 0) return;
    const woodMesh = new THREE.InstancedMesh(variant.wood, woodMaterial, list.length);
    const leafMesh = new THREE.InstancedMesh(variant.leaves, leafMaterial, list.length);
    const crowns = new Float32Array(list.length * 3);
    list.forEach((p, i) => {
      const k = p.size * between(r, 0.88, 1.12);
      q.setFromAxisAngle(FLAT, between(r, 0, Math.PI * 2));
      matrix.compose(mid.set(p.x, p.y - 0.15, p.z), q, sizeVec.set(k, k, k));
      woodMesh.setMatrixAt(i, matrix);
      leafMesh.setMatrixAt(i, matrix);
      const world = variant.crown.clone().multiplyScalar(k).applyQuaternion(q);
      crowns.set([p.x + world.x, p.y + world.y, p.z + world.z], i * 3);
    });
    variant.leaves.setAttribute("aCrown", new THREE.InstancedBufferAttribute(crowns, 3));
    for (const mesh of [woodMesh, leafMesh]) {
      mesh.castShadow = style.casts;
      mesh.receiveShadow = true;
      group.add(mesh);
      disposables.push(mesh);
    }
  });

  return {
    group,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
