import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { between, rng } from "./random";

/**
 * Animals that the descriptions of a site name: herds of spotted deer (chital) at the forest edge
 * on Nijhum Dwip, and water buffalo kept on the open chars of Hatiya. Every animal is drawn; none
 * was counted.
 */

interface Disposable {
  dispose(): void;
}

export interface FaunaOptions {
  readonly seed: number;
  readonly inner: number;
  readonly outer: number;
  readonly light: boolean;
  readonly groundAt: (x: number, z: number) => number;
  readonly deer: number;
  readonly buffalo: number;
  /** Where a deer may stand: dry ground at the forest edge. */
  readonly deerGround: (x: number, z: number) => boolean;
  /** Where a buffalo may stand: the open char beyond the forest. */
  readonly buffaloGround: (x: number, z: number) => boolean;
  readonly onCompile?: (shader: THREE.WebGLProgramParametersWithUniforms) => void;
}

type Paint = (p: THREE.Vector3) => THREE.Color;

/** A part of an animal, coloured in its own frame and then moved into place. */
function part(geometry: THREE.BufferGeometry, paint: Paint, matrix: THREE.Matrix4) {
  const g = geometry.index === null ? geometry : geometry.toNonIndexed();
  if (g !== geometry) geometry.dispose();
  const pos = g.getAttribute("position");
  const colours = new Float32Array(pos.count * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < pos.count; i += 1) {
    p.fromBufferAttribute(pos, i);
    const c = paint(p);
    colours[i * 3] = c.r;
    colours[i * 3 + 1] = c.g;
    colours[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  g.applyMatrix4(matrix);
  return g;
}

const at = (
  x: number,
  y: number,
  z: number,
  scale: readonly [number, number, number] = [1, 1, 1],
  pitch = 0,
  yaw = 0,
): THREE.Matrix4 =>
  new THREE.Matrix4().compose(
    new THREE.Vector3(x, y, z),
    new THREE.Quaternion().setFromEuler(new THREE.Euler(0, yaw, pitch, "YXZ")),
    new THREE.Vector3(...scale),
  );

const plain =
  (hex: string): Paint =>
  () =>
    new THREE.Color(hex);

/** A leg from the body down to the ground, its top at y. */
function legs(
  top: number,
  radius: number,
  spread: readonly [number, number],
  paint: Paint,
): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = [];
  for (const x of [spread[0], -spread[0]]) {
    for (const z of [spread[1], -spread[1]]) {
      const g = new THREE.CylinderGeometry(radius, radius * 0.7, top, 6, 2);
      g.translate(0, top / 2, 0);
      out.push(part(g, paint, at(x, 0, z)));
    }
  }
  return out;
}

/**
 * Chital: a slim, red-brown deer with white spots along the flanks, a white belly and throat,
 * about 0.9 m at the shoulder. Stags carry three-tined antlers.
 */
function deerGeometry(grazing: boolean, antlers: boolean): THREE.BufferGeometry {
  const coat = new THREE.Color("#8c5a34");
  const belly = new THREE.Color("#e6ddcc");
  const spot = new THREE.Color("#efe6d2");
  const body: Paint = (p) => {
    if (p.y < -0.35) return belly;
    const n = Math.sin(p.x * 23.1 + p.z * 7.3) * Math.sin(p.y * 19.7 - p.x * 5.1);
    return p.y > -0.1 && p.y < 0.75 && n > 0.62 ? spot : coat;
  };
  const parts: THREE.BufferGeometry[] = [
    part(new THREE.SphereGeometry(1, 18, 12), body, at(0, 0.82, 0, [0.6, 0.27, 0.21])),
    ...legs(0.62, 0.035, [0.4, 0.11], (p) => (p.y < 0.2 ? belly : coat)),
    part(
      new THREE.ConeGeometry(0.05, 0.22, 6),
      plain("#efe6d2"),
      at(-0.6, 0.86, 0, [1, 1, 1], 1.9),
    ),
  ];
  // The neck runs up and forward from the shoulders, or down to the grass when grazing.
  const neckPitch = grazing ? -1.05 : 0.75;
  const neckLength = 0.5;
  const nx = 0.42 + Math.cos(neckPitch) * neckLength;
  const ny = 0.92 + Math.sin(neckPitch) * neckLength;
  const neck = new THREE.CylinderGeometry(0.075, 0.12, neckLength, 8);
  neck.rotateZ(-Math.PI / 2);
  neck.translate(neckLength / 2, 0, 0);
  parts.push(
    part(neck, (p) => (p.y < -0.03 ? belly : coat), at(0.42, 0.92, 0, [1, 1, 1], neckPitch)),
  );
  const headPitch = grazing ? -1.35 : -0.35;
  parts.push(
    part(
      new THREE.SphereGeometry(1, 12, 8),
      (p) => (p.x > 0.6 ? new THREE.Color("#2b211a") : coat),
      at(
        nx + Math.cos(headPitch) * 0.12,
        ny + Math.sin(headPitch) * 0.12,
        0,
        [0.19, 0.085, 0.08],
        headPitch,
      ),
    ),
  );
  for (const side of [1, -1]) {
    const ear = new THREE.ConeGeometry(0.04, 0.13, 5);
    parts.push(part(ear, plain("#8a5228"), at(nx - 0.02, ny + 0.08, side * 0.07, [1, 1, 1], 0, 0)));
    if (antlers) {
      const beam = new THREE.CylinderGeometry(0.012, 0.02, 0.55, 5);
      beam.translate(0, 0.27, 0);
      const tilt = new THREE.Matrix4().compose(
        new THREE.Vector3(nx - 0.03, ny + 0.06, side * 0.05),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(side * 0.35, 0, 0.35)),
        new THREE.Vector3(1, 1, 1),
      );
      parts.push(part(beam, plain("#bfae8f"), tilt));
      const tine = new THREE.CylinderGeometry(0.008, 0.014, 0.18, 4);
      tine.translate(0, 0.09, 0);
      const brow = new THREE.Matrix4().compose(
        new THREE.Vector3(nx - 0.01, ny + 0.12, side * 0.06),
        new THREE.Quaternion().setFromEuler(new THREE.Euler(side * 0.2, 0, -0.9)),
        new THREE.Vector3(1, 1, 1),
      );
      parts.push(part(tine, plain("#bfae8f"), brow));
    }
  }
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/**
 * Water buffalo: heavy, slate-grey to black, about 1.5 m at the shoulder, with wide horns that
 * sweep back from the head.
 */
function buffaloGeometry(grazing: boolean): THREE.BufferGeometry {
  const hide = new THREE.Color("#34302e");
  const shin = new THREE.Color("#6a625a");
  const parts: THREE.BufferGeometry[] = [
    part(new THREE.SphereGeometry(1, 18, 12), plain("#34302e"), at(0, 1.05, 0, [1.12, 0.52, 0.46])),
    part(new THREE.SphereGeometry(1, 12, 8), plain("#302c2a"), at(0.55, 1.25, 0, [0.5, 0.4, 0.42])),
    ...legs(0.78, 0.085, [0.72, 0.26], (p) => (p.y < 0.3 ? shin : hide)),
    part(
      new THREE.CylinderGeometry(0.02, 0.04, 0.7, 5),
      plain("#2a2624"),
      at(-1.12, 0.8, 0, [1, 1, 1], -0.25),
    ),
  ];
  const pitch = grazing ? -0.95 : -0.15;
  const hx = 1.15 + Math.cos(pitch) * 0.45;
  const hy = 1.1 + Math.sin(pitch) * 0.45;
  const neck = new THREE.CylinderGeometry(0.28, 0.36, 0.6, 10);
  neck.rotateZ(-Math.PI / 2);
  neck.translate(0.3, 0, 0);
  parts.push(part(neck, plain("#34302e"), at(0.95, 1.12, 0, [1, 1, 1], pitch)));
  parts.push(
    part(
      new THREE.SphereGeometry(1, 12, 8),
      (p) => (p.x > 0.7 ? new THREE.Color("#5c5450") : hide),
      at(hx, hy, 0, [0.38, 0.2, 0.19], pitch - 0.5),
    ),
  );
  for (const side of [1, -1]) {
    // A horn: a crescent from the crown of the head, out to the side, back and a little up.
    const horn = new THREE.TorusGeometry(0.3, 0.05, 6, 14, Math.PI * 0.8);
    horn.rotateX(-Math.PI / 2);
    horn.translate(-0.3, 0, 0);
    // Turning it over, rather than mirroring it, keeps its faces outward on the other side.
    if (side > 0) horn.rotateX(Math.PI);
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(hx - 0.08, hy + 0.14, side * 0.1),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(-side * 0.35, 0, 0)),
      new THREE.Vector3(1, 1, 1),
    );
    parts.push(part(horn, plain("#4a443c"), m));
  }
  const merged = mergeGeometries(parts);
  for (const g of parts) g.dispose();
  return merged;
}

/** Herd positions: a few herds, each animal a few metres from its neighbours. */
function herds(
  count: number,
  size: number,
  spread: number,
  o: FaunaOptions,
  r: () => number,
  ground: (x: number, z: number) => boolean,
): { x: number; z: number; yaw: number }[] {
  const out: { x: number; z: number; yaw: number }[] = [];
  let left = count;
  for (let tries = 0; tries < 2000 && left > 0; tries += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = Math.sqrt(between(r, o.inner * o.inner, o.outer * o.outer));
    const cx = Math.cos(a) * d;
    const cz = Math.sin(a) * d;
    if (!ground(cx, cz)) continue;
    const heading = between(r, 0, Math.PI * 2);
    const want = Math.min(left, Math.round(between(r, size * 0.6, size * 1.4)));
    let placed = 0;
    for (let k = 0; k < want * 20 && placed < want; k += 1) {
      const x = cx + between(r, -spread, spread);
      const z = cz + between(r, -spread, spread);
      if (!ground(x, z)) continue;
      if (out.some((p) => Math.hypot(p.x - x, p.z - z) < spread * 0.3)) continue;
      out.push({ x, z, yaw: heading + between(r, -0.9, 0.9) });
      placed += 1;
    }
    left -= placed;
  }
  return out;
}

export function fauna(o: FaunaOptions): { group: THREE.Group; disposables: Disposable[] } {
  const r = rng(o.seed);
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const material = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.85,
    envMapIntensity: 0.5,
  });
  if (o.onCompile !== undefined) material.onBeforeCompile = o.onCompile;
  disposables.push(material);

  const place = (
    spots: readonly { x: number; z: number; yaw: number }[],
    poses: readonly THREE.BufferGeometry[],
    scale: readonly [number, number],
  ): void => {
    const buckets = poses.map(() => [] as THREE.Matrix4[]);
    for (const s of spots) {
      const k = Math.floor(r() * poses.length);
      const size = between(r, scale[0], scale[1]);
      buckets[k]?.push(
        new THREE.Matrix4().compose(
          new THREE.Vector3(s.x, o.groundAt(s.x, s.z) - 0.03, s.z),
          new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), s.yaw),
          new THREE.Vector3(size, size, size),
        ),
      );
    }
    poses.forEach((geometry, i) => {
      disposables.push(geometry);
      const list = buckets[i] ?? [];
      if (list.length === 0) return;
      const mesh = new THREE.InstancedMesh(geometry, material, list.length);
      list.forEach((m, j) => {
        mesh.setMatrixAt(j, m);
      });
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      group.add(mesh);
      disposables.push(mesh);
    });
  };

  if (o.deer > 0) {
    const spots = herds(Math.round(o.deer * (o.light ? 0.6 : 1)), 6, 7, o, r, o.deerGround);
    place(
      spots,
      [
        deerGeometry(true, false),
        deerGeometry(false, false),
        deerGeometry(true, true),
        deerGeometry(false, true),
      ],
      [0.9, 1.05],
    );
  }
  if (o.buffalo > 0) {
    const spots = herds(Math.round(o.buffalo * (o.light ? 0.7 : 1)), 5, 9, o, r, o.buffaloGround);
    place(spots, [buffaloGeometry(true), buffaloGeometry(false)], [0.92, 1.06]);
  }
  return { group, disposables };
}
