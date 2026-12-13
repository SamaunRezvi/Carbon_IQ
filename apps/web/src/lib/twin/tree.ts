import { BufferGeometry, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Form, RootKind } from "./species";
import { fbm } from "./noise";
import { between, rng } from "./random";
import { BREAST_HEIGHT } from "../breast-height";

export interface Built {
  /** Stem and branches as one mesh. */
  readonly wood: BufferGeometry;
  /** One matrix per leaf card. */
  readonly leaves: Matrix4[];
  /** One matrix per aerial root. */
  readonly roots: Matrix4[];
  /** Plank buttresses at the stem base. */
  readonly buttresses: Matrix4[];
  /** Where the stem is at breast height (1.37 m), the height the diameter is measured at. */
  readonly breast: { readonly at: Vector3; readonly radius: number } | null;
}

const UP = new Vector3(0, 1, 0);

interface RootSpec {
  readonly n: number;
  readonly reach: number;
  readonly h: readonly [number, number];
  readonly w: readonly [number, number];
}

// Typical sizes for each kind of breathing root, in metres. Drawn, not measured.
const ROOTS: Record<RootKind, RootSpec> = {
  cone: { n: 90, reach: 3.2, h: [0.2, 0.7], w: [0.018, 0.035] },
  pencil: { n: 160, reach: 2.6, h: [0.08, 0.28], w: [0.006, 0.01] },
  peg: { n: 60, reach: 1.8, h: [0.08, 0.2], w: [0.02, 0.035] },
  knee: { n: 30, reach: 1.6, h: [0.15, 0.35], w: [0.03, 0.05] },
  none: { n: 0, reach: 0, h: [0, 0], w: [0, 0] },
};

/**
 * A tube whose radius changes along a path, with bark texture coordinates. `rough` adds shallow
 * ridges and hollows so a stem is not a perfect cylinder.
 */
function taperedTube(
  points: readonly Vector3[],
  radii: readonly number[],
  sides: number,
  rough = 0,
  seed = 0,
): BufferGeometry {
  const positions: number[] = [];
  const normals: number[] = [];
  const uvs: number[] = [];
  const index: number[] = [];
  let along = 0;
  let normal = new Vector3(1, 0, 0);
  for (let i = 0; i < points.length; i += 1) {
    const p = points[i] ?? new Vector3();
    const next = points[Math.min(i + 1, points.length - 1)] ?? p;
    const prev = points[Math.max(i - 1, 0)] ?? p;
    const tangent = next.clone().sub(prev).normalize();
    // Carry the frame along the path so the bark does not twist.
    normal = normal.clone().sub(tangent.clone().multiplyScalar(normal.dot(tangent)));
    if (normal.lengthSq() < 1e-6) normal = new Vector3(0, 0, 1).cross(tangent);
    normal.normalize();
    const binormal = tangent.clone().cross(normal).normalize();
    if (i > 0) along += p.distanceTo(prev);
    const r = radii[i] ?? 0.01;
    for (let s = 0; s <= sides; s += 1) {
      const a = (s / sides) * Math.PI * 2;
      const dir = normal
        .clone()
        .multiplyScalar(Math.cos(a))
        .add(binormal.clone().multiplyScalar(Math.sin(a)));
      // Sampled on a circle, so the ridges meet up around the stem without a seam.
      const ridge =
        rough === 0
          ? 1
          : 1 +
            rough *
              (fbm(Math.cos(a) * 1.4 + 5, Math.sin(a) * 1.4 + along * 0.5, 3, seed) - 0.5) *
              2;
      const rr = r * ridge;
      positions.push(p.x + dir.x * rr, p.y + dir.y * rr, p.z + dir.z * rr);
      normals.push(dir.x, dir.y, dir.z);
      uvs.push(s / sides, along / Math.max(r * 6, 0.4));
    }
  }
  const row = sides + 1;
  for (let i = 0; i < points.length - 1; i += 1) {
    for (let s = 0; s < sides; s += 1) {
      const a = i * row + s;
      const b = a + row;
      // Counter-clockwise seen from outside, so the outer surface is the front face.
      index.push(a, a + 1, b, b, a + 1, b + 1);
    }
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(positions, 3));
  g.setAttribute("normal", new Float32BufferAttribute(normals, 3));
  g.setAttribute("uv", new Float32BufferAttribute(uvs, 2));
  g.setIndex(index);
  return g;
}

/** Points of a limb that starts along `dir` and bends under its own weight. */
function limb(
  start: Vector3,
  dir: Vector3,
  length: number,
  droop: number,
  steps: number,
  r: () => number,
): Vector3[] {
  const points: Vector3[] = [];
  const wobble = new Vector3(
    between(r, -1, 1),
    between(r, -0.3, 0.3),
    between(r, -1, 1),
  ).multiplyScalar(length * 0.06);
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    points.push(
      start
        .clone()
        .add(dir.clone().multiplyScalar(length * t))
        .add(new Vector3(0, -droop * length * t * t, 0))
        .add(wobble.clone().multiplyScalar(Math.sin(t * Math.PI))),
    );
  }
  return points;
}

const FACE = new Vector3(0, 0, 1);

/**
 * A leaf spray mostly faces the sky and leans out from the stem, as real foliage turns to the
 * light; a random tilt and roll keep the crown from looking combed. Seen from above that shows
 * the leaf surfaces, from below their paler undersides.
 */
function leafCard(at: Vector3, size: number, r: () => number): Matrix4 {
  const out = new Vector3(at.x, 0, at.z);
  if (out.lengthSq() < 1e-6) out.set(between(r, -1, 1), 0, between(r, -1, 1));
  out.normalize();
  const facing = new Vector3(0, 1, 0)
    .addScaledVector(out, between(r, 0.35, 0.9))
    .add(new Vector3(between(r, -0.45, 0.45), between(r, -0.2, 0.2), between(r, -0.45, 0.45)))
    .normalize();
  const q = new Quaternion()
    .setFromUnitVectors(FACE, facing)
    .multiply(new Quaternion().setFromAxisAngle(FACE, between(r, 0, Math.PI * 2)));
  return new Matrix4().compose(at, q, new Vector3(size, size, size));
}

/**
 * Builds one tree. Height and stem diameter are the measured values; the branching, crown and
 * roots follow the growth form and a seed, so they are drawn, not measured.
 */
export function buildTree(
  form: Form,
  height: number,
  dbhCm: number,
  seed: number,
  detail: "full" | "low",
  groundAt: (x: number, z: number) => number,
  origin: Vector3,
): Built {
  const r = rng(seed);
  const sides = detail === "full" ? 14 : 7;
  const radius = dbhCm / 200;
  const parts: BufferGeometry[] = [];
  const leaves: Matrix4[] = [];

  // Stem: a slight lean and bend, flared where it meets the mud.
  const lean = new Vector3(between(r, -1, 1), 0, between(r, -1, 1))
    .normalize()
    .multiplyScalar(between(r, 0, 0.05));
  const stemPoints: Vector3[] = [];
  const stemRadii: number[] = [];
  const steps = detail === "full" ? 16 : 8;
  for (let i = 0; i <= steps; i += 1) {
    const t = i / steps;
    const y = -0.3 + (height + 0.3) * t;
    const bend = Math.sin(t * Math.PI * between(r, 0.8, 1.4)) * height * 0.015;
    stemPoints.push(new Vector3(lean.x * y + bend, y, lean.z * y + bend * 0.5));
    const flare = y < 1.3 ? 1 + (1.3 - Math.max(y, 0)) * (0.35 + form.buttress * 0.4) : 1;
    stemRadii.push(Math.max(radius * (1 - 0.82 * t) * flare, 0.012));
  }
  parts.push(
    taperedTube(stemPoints, stemRadii, sides, detail === "full" ? 0.07 : 0.04, seed % 997),
  );
  const stemAt = (t: number): Vector3 => {
    const i = Math.min(Math.round(t * steps), steps);
    return (stemPoints[i] ?? new Vector3()).clone();
  };
  const stemRadius = (t: number): number =>
    stemRadii[Math.min(Math.round(t * steps), steps)] ?? radius;

  const full = detail === "full";
  const tube = (points: readonly Vector3[], r0: number, r1: number, n: number): void => {
    parts.push(
      taperedTube(
        points,
        points.map((_, i) =>
          Math.max(r0 + ((r1 - r0) * i) / Math.max(points.length - 1, 1), 0.004),
        ),
        n,
      ),
    );
  };
  // A sapling a couple of metres tall carries a few small sprays, not a full crown.
  const young = Math.min(1, 0.3 + height / 10);
  const cardSize = (): number =>
    form.leafSize * between(r, 1.0, 1.5) * Math.min(1.1, 0.4 + height / 16);
  const cluster = (at: Vector3, cards: number): void => {
    // Some sprays are missing, so sky shows through the crown as it does in a real one.
    if (full && r() < 0.14) return;
    const offset = new Vector3(
      between(r, -0.45, 0.45),
      between(r, -0.25, 0.35) - form.droop * 0.35,
      between(r, -0.45, 0.45),
    ).multiplyScalar(form.leafSize);
    const pos = at.clone().add(offset);
    const size = cardSize();
    // Cards stacked on one point read as a round puff from above; strung out along the shoot
    // and stepped down in size they read as a spray with a ragged edge.
    const reach = new Vector3(at.x, 0, at.z).normalize();
    if (reach.lengthSq() < 0.5) reach.set(1, 0, 0);
    for (let k = 0; k < cards; k += 1) {
      const step = size * (k * 0.32 + between(r, -0.12, 0.12));
      const spot = pos
        .clone()
        .addScaledVector(reach, step)
        .add(
          new Vector3(
            between(r, -0.18, 0.18),
            between(r, -0.12, 0.08),
            between(r, -0.18, 0.18),
          ).multiplyScalar(size),
        );
      leaves.push(leafCard(spot, size * between(r, 0.72, 1) * (1 - k * 0.08), r));
    }
  };
  const along = (points: readonly Vector3[], u: number): Vector3 =>
    (
      points[Math.min(Math.round(u * (points.length - 1)), points.length - 1)] ?? new Vector3()
    ).clone();
  const heading = (points: readonly Vector3[], u: number): Vector3 => {
    const i = Math.min(Math.round(u * (points.length - 1)), points.length - 2);
    return (points[i + 1] ?? new Vector3(0, 1, 0))
      .clone()
      .sub(points[i] ?? new Vector3())
      .normalize();
  };

  /** Leafy shoots along the outer part of a limb and a tuft at its tip. */
  const shoots = (points: readonly Vector3[], length: number, r0: number): void => {
    const twigs = full ? Math.round(between(r, 2, 3)) : 1;
    const cards = full ? 3 : 2;
    for (let k = 0; k < twigs; k += 1) {
      const u = between(r, 0.45, 0.95);
      const side = heading(points, u).applyAxisAngle(
        UP,
        (k % 2 === 0 ? 1 : -1) * between(r, 0.5, 1.1),
      );
      side.y += between(r, 0.05, 0.4);
      side.normalize();
      const twigPoints = limb(
        along(points, u),
        side,
        length * between(r, 0.3, 0.45),
        form.droop,
        3,
        r,
      );
      if (full) tube(twigPoints, Math.max(r0 * 0.35, 0.005), 0.003, 4);
      const clusters = Math.max(
        1,
        Math.round(between(r, 3, 5) * form.leafDensity * (full ? 1 : 0.6) * young),
      );
      for (let c = 0; c < clusters; c += 1) cluster(along(twigPoints, between(r, 0.3, 1)), cards);
    }
    for (let c = 0; c < (full ? 3 : 2); c += 1) cluster(along(points, 1), cards);
  };

  // Main branches spiral up the crown; each forks into side branches that carry the shoots.
  const count = Math.max(
    2,
    Math.round(between(r, form.branches[0], form.branches[1]) * (full ? 1 : 0.7) * young),
  );
  const crownHalf = (form.crownWidth * height) / 2;
  for (let b = 0; b < count; b += 1) {
    const t = form.crownStart + ((1 - form.crownStart) * 0.9 * (b + between(r, 0, 0.6))) / count;
    const yaw = b * 2.39996 + between(r, -0.4, 0.4);
    const upper = (t - form.crownStart) / (1 - form.crownStart);
    const tilt = ((form.branchAngle - upper * 22 + between(r, -8, 8)) * Math.PI) / 180;
    const dir = new Vector3(
      Math.sin(tilt) * Math.cos(yaw),
      Math.cos(tilt),
      Math.sin(tilt) * Math.sin(yaw),
    );
    const length =
      (crownHalf * (1.15 - upper * 0.55) * between(r, 0.8, 1.15)) / Math.max(Math.sin(tilt), 0.4);
    // Starts inside the stem so the joint has no gap.
    const start = stemAt(t);
    const branchPoints = limb(start, dir, length, form.droop * 0.35, full ? 8 : 4, r);
    const r0 = Math.max(stemRadius(t) * 0.6, 0.012);
    tube(branchPoints, r0, r0 * 0.22, Math.max(sides - 4, 5));
    shoots(branchPoints, length, r0 * 0.3);

    const forks = full ? Math.round(between(r, 2, 3)) : 1;
    for (let f = 0; f < forks; f += 1) {
      const u = between(r, 0.3, 0.75);
      const sideDir = heading(branchPoints, u).applyAxisAngle(
        UP,
        (f % 2 === 0 ? 1 : -1) * between(r, 0.45, 0.95),
      );
      sideDir.y += between(r, -0.05, 0.35);
      sideDir.normalize();
      const forkLength = length * between(r, 0.35, 0.55) * (1 - u * 0.4);
      const forkPoints = limb(
        along(branchPoints, u),
        sideDir,
        forkLength,
        form.droop * 0.6,
        full ? 5 : 3,
        r,
      );
      const fr = Math.max(r0 * (1 - u * 0.75) * 0.65, 0.006);
      tube(forkPoints, fr, fr * 0.25, Math.max(sides - 6, 4));
      shoots(forkPoints, forkLength, fr * 0.4);
    }
  }
  // A leader at the top so the crown is not flat.
  for (let c = 0; c < 4 * form.leafDensity * young; c += 1) {
    const top = stemAt(between(r, 0.9, 1)).add(
      new Vector3(between(r, -0.6, 0.6), between(r, -0.2, 0.6), between(r, -0.6, 0.6)),
    );
    leaves.push(leafCard(top, form.leafSize * 1.1, r));
  }

  // Aerial roots around the stem. Their sizes follow the form, they were not counted.
  const roots: Matrix4[] = [];
  const rootSpec = ROOTS[form.roots];
  const rootCount = Math.round(
    rootSpec.n * (detail === "full" ? 1 : 0.35) * Math.min(1.4, 0.6 + dbhCm / 40),
  );
  for (let i = 0; i < rootCount; i += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = radius * 1.5 + Math.pow(r(), 0.7) * rootSpec.reach;
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    const h = between(r, rootSpec.h[0], rootSpec.h[1]) * (1 - (d / (rootSpec.reach + 0.5)) * 0.5);
    const w = between(r, rootSpec.w[0], rootSpec.w[1]);
    const y = groundAt(origin.x + x, origin.z + z) - origin.y;
    const tilt = new Quaternion().setFromAxisAngle(
      new Vector3(between(r, -1, 1), 0, between(r, -1, 1)).normalize(),
      between(r, 0, 0.15),
    );
    roots.push(new Matrix4().compose(new Vector3(x, y - 0.02, z), tilt, new Vector3(w, h, w)));
  }

  const buttresses: Matrix4[] = [];
  if (form.buttress >= 0.8) {
    const fins = Math.round(between(r, 4, 6));
    for (let i = 0; i < fins; i += 1) {
      const a = (i / fins) * Math.PI * 2 + between(r, -0.3, 0.3);
      const reach = radius * between(r, 3, 5);
      buttresses.push(
        new Matrix4().compose(
          new Vector3(0, -0.05, 0),
          new Quaternion().setFromAxisAngle(UP, -a),
          new Vector3(reach, radius * between(r, 4, 6), radius * 0.35),
        ),
      );
    }
  }

  const wood = mergeGeometries(parts, false);
  parts.forEach((p) => {
    p.dispose();
  });
  let breast: Built["breast"] = null;
  const tb = (BREAST_HEIGHT + 0.3) / (height + 0.3);
  if (tb < 1) {
    const f = tb * steps;
    const i0 = Math.floor(f);
    const i1 = Math.min(i0 + 1, steps);
    const k = f - i0;
    const p0 = stemPoints[i0] ?? new Vector3();
    const p1 = stemPoints[i1] ?? p0;
    breast = {
      at: p0.clone().lerp(p1, k),
      radius: (stemRadii[i0] ?? radius) * (1 - k) + (stemRadii[i1] ?? radius) * k,
    };
  }
  return { wood, leaves, roots, buttresses, breast };
}
