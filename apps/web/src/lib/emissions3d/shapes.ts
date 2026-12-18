import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm } from "../twin/noise";

/**
 * Geometry helpers for the kiln views. Every texture coordinate is in metres, so one brick or
 * ground texture keeps its real size on every surface; each texture's repeat sets its tile.
 */

/** Rewrites texture coordinates from positions, projecting each face along its normal. */
export function metreUV(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const p = g.attributes.position;
  const n = g.attributes.normal;
  if (p === undefined || n === undefined) return g;
  const uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i += 1) {
    const ax = Math.abs(n.getX(i));
    const ay = Math.abs(n.getY(i));
    const az = Math.abs(n.getZ(i));
    const x = p.getX(i);
    const y = p.getY(i);
    const z = p.getZ(i);
    if (ay >= ax && ay >= az) {
      uv[i * 2] = x;
      uv[i * 2 + 1] = z;
    } else if (ax >= az) {
      uv[i * 2] = z;
      uv[i * 2 + 1] = y;
    } else {
      uv[i * 2] = x;
      uv[i * 2 + 1] = y;
    }
  }
  g.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return g;
}

/** Straight round stock between two world-space points. */
export function bar(
  a: THREE.Vector3,
  b: THREE.Vector3,
  r: number,
  segments = 8,
): THREE.BufferGeometry {
  const axis = b.clone().sub(a);
  const g = new THREE.CylinderGeometry(r, r, axis.length(), segments);
  g.applyQuaternion(
    new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), axis.normalize()),
  );
  const centre = a.clone().lerp(b, 0.5);
  return metreUV(g.translate(centre.x, centre.y, centre.z));
}

/** A box standing on y, centred on x and z, turned about y, with texture in metres. */
export function box(
  w: number,
  h: number,
  d: number,
  x: number,
  y: number,
  z: number,
  turn = 0,
): THREE.BufferGeometry {
  const g = new THREE.BoxGeometry(w, h, d);
  g.translate(0, h / 2, 0);
  if (turn !== 0) g.rotateY(turn);
  g.translate(x, y, z);
  return metreUV(g);
}

/** Joins pieces into one geometry, dropping the pieces; extra attributes named in keep stay. */
export function merge(
  parts: THREE.BufferGeometry[],
  keep: readonly string[] = [],
): THREE.BufferGeometry {
  const clean = parts.map((g) => (g.index === null ? g : g.toNonIndexed()));
  const kept = new Set(["position", "normal", "uv", "color", ...keep]);
  for (const g of clean) {
    for (const name of Object.keys(g.attributes)) {
      if (!kept.has(name)) {
        g.deleteAttribute(name);
      }
    }
  }
  const joined = mergeGeometries(clean, false);
  for (const g of parts) g.dispose();
  for (const g of clean) g.dispose();
  return joined;
}

/** Paints one colour on every vertex, so merged pieces can differ in tint. */
export function tint(g: THREE.BufferGeometry, c: THREE.Color): THREE.BufferGeometry {
  const p = g.attributes.position;
  if (p === undefined) return g;
  const colours = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i += 1) {
    colours[i * 3] = c.r;
    colours[i * 3 + 1] = c.g;
    colours[i * 3 + 2] = c.b;
  }
  g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  return g;
}

/**
 * A rounded rectangle centred on the origin, as a closed outline in the x-z plane: a racetrack
 * when the corner radius is half the width.
 */
export interface Track {
  /** Half length along x and half width along z. */
  readonly a: number;
  readonly b: number;
  /** Corner radius. */
  readonly r: number;
}

export function trackLength(t: Track): number {
  return 4 * (t.a - t.r) + 4 * (t.b - t.r) + 2 * Math.PI * t.r;
}

export interface OnTrack {
  readonly x: number;
  readonly z: number;
  /** Outward normal in the x-z plane. */
  readonly nx: number;
  readonly nz: number;
}

/**
 * The point at a distance along the outline, starting at the left end of the front side (+z) and
 * running towards +x.
 */
export function trackPoint(t: Track, distance: number): OnTrack {
  const sx = 2 * (t.a - t.r);
  const sz = 2 * (t.b - t.r);
  const arc = (Math.PI / 2) * t.r;
  const total = trackLength(t);
  let d = ((distance % total) + total) % total;
  const corner = (cx: number, cz: number, from: number): OnTrack => {
    const angle = from - d / t.r;
    return {
      x: cx + Math.cos(angle) * t.r,
      z: cz + Math.sin(angle) * t.r,
      nx: Math.cos(angle),
      nz: Math.sin(angle),
    };
  };
  const ia = t.a - t.r;
  const ib = t.b - t.r;
  if (d < sx) return { x: -ia + d, z: t.b, nx: 0, nz: 1 };
  d -= sx;
  if (d < arc) return corner(ia, ib, Math.PI / 2);
  d -= arc;
  if (d < sz) return { x: t.a, z: ib - d, nx: 1, nz: 0 };
  d -= sz;
  if (d < arc) return corner(ia, -ib, 0);
  d -= arc;
  if (d < sx) return { x: ia - d, z: -t.b, nx: 0, nz: -1 };
  d -= sx;
  if (d < arc) return corner(-ia, -ib, -Math.PI / 2);
  d -= arc;
  if (d < sz) return { x: -t.a, z: -ib + d, nx: -1, nz: 0 };
  d -= sz;
  return corner(-ia, ib, Math.PI);
}

/** The outline as a 2D shape path. Shape y is world -z, as the extrusion is turned upright. */
export function trackPath(t: Track, path: THREE.Path | THREE.Shape, steps = 160): void {
  const total = trackLength(t);
  for (let i = 0; i <= steps; i += 1) {
    const p = trackPoint(t, (i / steps) * total);
    if (i === 0) path.moveTo(p.x, -p.z);
    else path.lineTo(p.x, -p.z);
  }
}

/**
 * A ring of solid between two outlines, from the ground to a height: caps take the first
 * material, walls the second.
 */
export function ringSolid(outer: Track, inner: Track | null, height: number): THREE.BufferGeometry {
  const shape = new THREE.Shape();
  trackPath(outer, shape);
  if (inner !== null) {
    const hole = new THREE.Path();
    trackPath(inner, hole);
    shape.holes.push(hole);
  }
  const g = new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, steps: 1 });
  g.rotateX(-Math.PI / 2);
  // Extrusion texture coordinates are in shape units, already metres; walls get theirs again
  // from their positions so courses of brick stay level.
  return metreUV(g);
}

/**
 * Earth banked against the outside of a kiln wall: from part way up the wall down to the
 * ground a few metres out, as kilns are built partly below ground.
 */
export function bank(
  outline: Track,
  top: number,
  reach: number,
  seed: number,
): THREE.BufferGeometry {
  const steps = 220;
  const total = trackLength(outline);
  const positions: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  for (let i = 0; i <= steps; i += 1) {
    const p = trackPoint(outline, (i / steps) * total);
    const wobble = 0.8 + fbm(p.x * 0.15, p.z * 0.15, 3, seed) * 0.5;
    const out = reach * wobble;
    const x1 = p.x + p.nx * out;
    const z1 = p.z + p.nz * out;
    positions.push(p.x + p.nx * 0.02, top, p.z + p.nz * 0.02, x1, -0.05, z1);
    uvs.push(p.x, p.z, x1, z1);
    if (i < steps) {
      const k = i * 2;
      index.push(k, k + 1, k + 2, k + 1, k + 3, k + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** A heap of loose material: a lumpy, flattened dome on the ground. */
export function mound(
  radius: number,
  height: number,
  x: number,
  z: number,
  seed: number,
  lumps = 0.12,
): THREE.BufferGeometry {
  const g = new THREE.SphereGeometry(1, 48, 18, 0, Math.PI * 2, 0, Math.PI / 2);
  const p = g.attributes.position;
  if (p !== undefined) {
    for (let i = 0; i < p.count; i += 1) {
      const ux = p.getX(i);
      const uy = p.getY(i);
      const uz = p.getZ(i);
      // A heap slumps: steep at the foot, rounded on top, never a perfect dome.
      const n = fbm(ux * 2.2 + seed, uz * 2.2 - seed, 4, seed);
      const k = 1 + (n - 0.5) * lumps * 2;
      const r = radius * k * (1 + (fbm(ux * 9, uz * 9, 2, seed + 5) - 0.5) * lumps);
      // Loose material lies near its angle of repose: a rounded cone rather than a dome.
      const cone = 1 - Math.hypot(ux, uz);
      p.setXYZ(i, x + ux * r, (cone * 0.65 + uy * 0.35) * height * k, z + uz * r);
    }
  }
  g.computeVertexNormals();
  return metreUV(g);
}

/** Even shadow-casting settings for a solid part. */
export function solid<T extends THREE.Object3D>(o: T, casts = true): T {
  o.castShadow = casts;
  o.receiveShadow = true;
  return o;
}
