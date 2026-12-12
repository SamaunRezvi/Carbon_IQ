import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { between, rng } from "./random";
import { corrugated, thatch } from "./village";

/**
 * Tong ghor: huts raised on stilts in the forest, from which guards and forest staff watch the
 * stand, the tide and the wildlife. Two kinds are drawn: a bamboo machan with a platform and a
 * thatched roof, and a timber watchtower with a plank cabin, a railed balcony and a tin roof, as
 * the Forest Department builds them. Where they stand is drawn; none is mapped.
 */

interface Disposable {
  dispose(): void;
}

export interface MachanOptions {
  readonly seed: number;
  readonly count: number;
  readonly inner: number;
  readonly outer: number;
  readonly groundAt: (x: number, z: number) => number;
  /** Where a hut may stand: firm mud or dry ground, not water, pools or channels. */
  readonly ground: (x: number, z: number) => boolean;
  /** Stems already standing, kept clear of the stilts. */
  readonly stems: readonly THREE.Vector2[];
  readonly onCompile?: (shader: THREE.WebGLProgramParametersWithUniforms) => void;
}

export interface Machans {
  readonly group: THREE.Group;
  readonly disposables: Disposable[];
  /** Whether a tree could stand at a point without growing through a hut. */
  readonly clear: (x: number, z: number) => boolean;
}

interface Spot {
  readonly x: number;
  readonly z: number;
  readonly kind: "bamboo" | "tower";
}

/** Builds parts in a hut's own frame, coloured, ready to merge. */
class Parts {
  readonly wood: THREE.BufferGeometry[] = [];
  readonly thatch: THREE.BufferGeometry[] = [];
  readonly tin: THREE.BufferGeometry[] = [];
  private readonly up = new THREE.Vector3(0, 1, 0);

  constructor(
    private readonly r: () => number,
    private readonly frame: THREE.Matrix4,
  ) {}

  private paint(g: THREE.BufferGeometry, colour: THREE.Color): THREE.BufferGeometry {
    const flat = g.index === null ? g : g.toNonIndexed();
    if (flat !== g) g.dispose();
    const count = flat.getAttribute("position").count;
    const colours = new Float32Array(count * 3);
    const shade = between(this.r, 0.88, 1.08);
    for (let i = 0; i < count; i += 1) {
      colours[i * 3] = colour.r * shade;
      colours[i * 3 + 1] = colour.g * shade;
      colours[i * 3 + 2] = colour.b * shade;
    }
    flat.setAttribute("color", new THREE.BufferAttribute(colours, 3));
    return flat;
  }

  /** A pole or beam from a to b. */
  rod(a: THREE.Vector3, b: THREE.Vector3, radius: number, colour: string): void {
    const length = a.distanceTo(b);
    const g = new THREE.CylinderGeometry(radius * 0.9, radius, length, 6, 1);
    const m = new THREE.Matrix4().compose(
      a.clone().add(b).multiplyScalar(0.5),
      new THREE.Quaternion().setFromUnitVectors(this.up, b.clone().sub(a).normalize()),
      new THREE.Vector3(1, 1, 1),
    );
    g.applyMatrix4(m).applyMatrix4(this.frame);
    this.wood.push(this.paint(g, new THREE.Color(colour)));
  }

  /** A plank, floor or wall. */
  box(centre: THREE.Vector3, size: readonly [number, number, number], colour: string): void {
    const g = new THREE.BoxGeometry(...size);
    g.translate(centre.x, centre.y, centre.z);
    g.applyMatrix4(this.frame);
    this.wood.push(this.paint(g, new THREE.Color(colour)));
  }

  /** A hipped roof: a four-sided pyramid over a square of the given half side. */
  roof(y: number, half: number, rise: number, kind: "thatch" | "tin"): void {
    const g = new THREE.ConeGeometry(half * Math.SQRT2, rise, 4, 1, false);
    g.rotateY(Math.PI / 4);
    g.translate(0, y + rise / 2, 0);
    g.applyMatrix4(this.frame);
    (kind === "thatch" ? this.thatch : this.tin).push(g);
  }

  /** A ladder from the ground to a floor, with rungs about a foot apart. */
  ladder(foot: THREE.Vector3, top: THREE.Vector3, colour: string): void {
    const side = new THREE.Vector3(1, 0, 0).multiplyScalar(0.24);
    this.rod(foot.clone().sub(side), top.clone().sub(side), 0.035, colour);
    this.rod(foot.clone().add(side), top.clone().add(side), 0.035, colour);
    const rungs = Math.floor(foot.distanceTo(top) / 0.33);
    for (let k = 1; k < rungs; k += 1) {
      const p = foot.clone().lerp(top, k / rungs);
      this.rod(p.clone().sub(side), p.clone().add(side), 0.022, colour);
    }
  }
}

const v = (x: number, y: number, z: number): THREE.Vector3 => new THREE.Vector3(x, y, z);

/** A bamboo machan: four poles, a slatted platform with a rail, and a low thatched roof. */
function bamboo(p: Parts, r: () => number): void {
  const half = 0.95;
  const floor = between(r, 2.8, 3.4);
  const top = floor + 2;
  const cane = "#a48c5c";
  const corners = [
    [half, half],
    [-half, half],
    [-half, -half],
    [half, -half],
  ] as const;
  for (const [x, z] of corners) {
    p.rod(v(x * 1.05, -0.3, z * 1.05), v(x, top, z), 0.055, cane);
  }
  // Ties and crossed braces on two sides keep the poles from racking.
  for (let i = 0; i < 4; i += 1) {
    const [ax, az] = corners[i] ?? [0, 0];
    const [bx, bz] = corners[(i + 1) % 4] ?? [0, 0];
    p.rod(v(ax, floor, az), v(bx, floor, bz), 0.045, cane);
    p.rod(v(ax, floor + 0.85, az), v(bx, floor + 0.85, bz), 0.035, cane);
    if (i % 2 === 0) {
      p.rod(v(ax, 0.4, az), v(bx, floor - 0.1, bz), 0.035, cane);
      p.rod(v(bx, 0.4, bz), v(ax, floor - 0.1, az), 0.035, cane);
    }
  }
  p.box(v(0, floor + 0.05, 0), [half * 2.3, 0.08, half * 2.3], "#937a50");
  p.roof(top, half * 1.45, between(r, 0.8, 1.1), "thatch");
  p.ladder(v(0, 0, half + 1.3), v(0, floor, half + 0.05), cane);
}

/** A timber watchtower: braced posts, a plank cabin, a railed balcony and a tin roof. */
function tower(p: Parts, r: () => number): void {
  const half = 1.3;
  const floor = between(r, 5.2, 6);
  const top = floor + 2.2;
  const timber = "#6c6257";
  const plank = "#857a6c";
  const corners = [
    [half, half],
    [-half, half],
    [-half, -half],
    [half, -half],
  ] as const;
  for (const [x, z] of corners) {
    p.rod(v(x * 1.12, -0.3, z * 1.12), v(x, top, z), 0.1, timber);
  }
  const tiers = [0.6, floor * 0.5, floor - 0.2];
  for (let i = 0; i < 4; i += 1) {
    const [ax, az] = corners[i] ?? [0, 0];
    const [bx, bz] = corners[(i + 1) % 4] ?? [0, 0];
    for (const y of tiers) p.rod(v(ax, y, az), v(bx, y, bz), 0.05, timber);
    for (let t = 0; t < tiers.length - 1; t += 1) {
      const lo = tiers[t] ?? 0;
      const hi = tiers[t + 1] ?? 0;
      p.rod(v(ax, lo, az), v(bx, hi, bz), 0.04, timber);
      p.rod(v(bx, lo, bz), v(ax, hi, az), 0.04, timber);
    }
  }
  // The floor runs out past the posts at the front as a balcony.
  p.box(v(0, floor, 0.45), [half * 2.6, 0.14, half * 2.6 + 0.9], plank);
  const wall = 1.9;
  p.box(v(0, floor + wall / 2, -half), [half * 2, wall, 0.06], plank);
  p.box(v(-half, floor + wall / 2, -0.1), [0.06, wall, half * 1.8], plank);
  p.box(v(half, floor + wall / 2, -0.1), [0.06, wall, half * 1.8], plank);
  // Front of the cabin: a low wall under an open window band.
  p.box(v(0, floor + 0.45, half - 0.5), [half * 2, 0.9, 0.06], plank);
  // The balcony rail with its crossed lattice.
  const front = half + 0.85;
  p.rod(v(-half, floor + 1, front), v(half, floor + 1, front), 0.035, timber);
  p.rod(v(-half, floor + 0.1, front), v(half, floor + 0.1, front), 0.035, timber);
  for (let x = -half; x < half - 0.01; x += 0.52) {
    p.rod(v(x, floor + 0.1, front), v(x + 0.52, floor + 1, front), 0.02, timber);
    p.rod(v(x + 0.52, floor + 0.1, front), v(x, floor + 1, front), 0.02, timber);
  }
  for (const x of [-half, half]) {
    p.rod(v(x, floor, front), v(x, top, front - 0.3), 0.06, timber);
  }
  p.roof(top, half * 1.75, between(r, 0.9, 1.25), "tin");
  p.ladder(v(-half - 0.6, 0, front + 1.6), v(-half - 0.6, floor, front - 0.1), timber);
}

export function machans(o: MachanOptions): Machans {
  const r = rng(o.seed);
  const spots: Spot[] = [];
  for (let tries = 0; tries < 3000 && spots.length < o.count; tries += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = Math.sqrt(between(r, o.inner * o.inner, o.outer * o.outer));
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    // The whole footprint must be firm, not only its middle.
    if (![-2, 2].every((dx) => [-2, 2].every((dz) => o.ground(x + dx, z + dz)))) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 28)) continue;
    if (o.stems.some((s) => Math.hypot(s.x - x, s.y - z) < 3.5)) continue;
    spots.push({ x, z, kind: spots.length % 2 === 0 ? "tower" : "bamboo" });
  }

  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const wood: THREE.BufferGeometry[] = [];
  const thatchRoofs: THREE.BufferGeometry[] = [];
  const tinRoofs: THREE.BufferGeometry[] = [];
  for (const s of spots) {
    // Facing the plot, so the ladder and balcony are seen from it.
    const yaw = Math.atan2(-s.x, -s.z) + between(r, -0.5, 0.5);
    const frame = new THREE.Matrix4().compose(
      new THREE.Vector3(s.x, o.groundAt(s.x, s.z), s.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw),
      new THREE.Vector3(1, 1, 1),
    );
    const parts = new Parts(r, frame);
    if (s.kind === "tower") tower(parts, r);
    else bamboo(parts, r);
    wood.push(...parts.wood);
    thatchRoofs.push(...parts.thatch);
    tinRoofs.push(...parts.tin);
  }

  const add = (geometries: THREE.BufferGeometry[], material: THREE.Material): void => {
    if (o.onCompile !== undefined) material.onBeforeCompile = o.onCompile;
    disposables.push(material);
    if (geometries.length === 0) return;
    const merged = mergeGeometries(geometries);
    for (const g of geometries) g.dispose();
    const mesh = new THREE.Mesh(merged, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(merged);
  };
  add(wood, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.92 }));
  const straw = thatch(o.seed + 3);
  straw.repeat.set(3, 3);
  add(thatchRoofs, new THREE.MeshStandardMaterial({ map: straw, roughness: 1, color: "#d2c3a0" }));
  const sheet = corrugated(o.seed + 4);
  sheet.repeat.set(4, 1);
  add(
    tinRoofs,
    new THREE.MeshStandardMaterial({
      map: sheet,
      roughness: 0.5,
      metalness: 0.35,
      color: "#b4b8b8",
    }),
  );
  disposables.push(straw, sheet);

  return {
    group,
    disposables,
    clear: (x, z) => spots.every((s) => Math.hypot(s.x - x, s.z - z) > 4.2),
  };
}
