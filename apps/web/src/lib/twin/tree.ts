import { BufferGeometry, Float32BufferAttribute, Matrix4, Quaternion, Vector3 } from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Form, RootKind } from "./species";
import { between, rng } from "./random";

export interface Built {
  /** Stem and branches as one mesh. */
  readonly wood: BufferGeometry;
  /** One matrix per leaf card. */
  readonly leaves: Matrix4[];
  /** One matrix per aerial root. */
  readonly roots: Matrix4[];
  /** Plank buttresses at the stem base. */
  readonly buttresses: Matrix4[];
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

/** A tube whose radius changes along a path, with bark texture coordinates. */
function taperedTube(
  points: readonly Vector3[],
  radii: readonly number[],
  sides: number,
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
      positions.push(p.x + dir.x * r, p.y + dir.y * r, p.z + dir.z * r);
      normals.push(dir.x, dir.y, dir.z);
      uvs.push(s / sides, along / Math.max(r * 6, 0.4));
    }
  }
  const row = sides + 1;
  for (let i = 0; i < points.length - 1; i += 1) {
    for (let s = 0; s < sides; s += 1) {
      const a = i * row + s;
      const b = a + row;
      index.push(a, b, a + 1, b, b + 1, a + 1);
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

function leafCard(at: Vector3, size: number, r: () => number): Matrix4 {
  const q = new Quaternion().setFromAxisAngle(
    new Vector3(between(r, -1, 1), between(r, -1, 1), between(r, -1, 1)).normalize(),
    between(r, 0, Math.PI * 2),
  );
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
  const sides = detail === "full" ? 10 : 6;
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
  parts.push(taperedTube(stemPoints, stemRadii, sides));
  const stemAt = (t: number): Vector3 => {
    const i = Math.min(Math.round(t * steps), steps);
    return (stemPoints[i] ?? new Vector3()).clone();
  };
  const stemRadius = (t: number): number =>
    stemRadii[Math.min(Math.round(t * steps), steps)] ?? radius;

  // Main branches spiral up the crown.
  const count = Math.round(
    between(r, form.branches[0], form.branches[1]) * (detail === "full" ? 1 : 0.7),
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
    const start = stemAt(t);
    const branchPoints = limb(start, dir, length, form.droop * 0.35, detail === "full" ? 7 : 4, r);
    const r0 = Math.max(stemRadius(t) * 0.55, 0.012);
    parts.push(
      taperedTube(
        branchPoints,
        branchPoints.map((_, i) => Math.max(r0 * (1 - (0.8 * i) / branchPoints.length), 0.006)),
        Math.max(sides - 4, 4),
      ),
    );

    // Twigs along the outer half of each branch carry the leaves.
    const twigs = detail === "full" ? Math.round(between(r, 2, 4)) : 2;
    for (let k = 0; k < twigs; k += 1) {
      const at = branchPoints[Math.floor(branchPoints.length * between(r, 0.4, 0.9))] ?? start;
      const side = dir.clone().applyAxisAngle(UP, between(r, -0.9, 0.9));
      side.y += between(r, 0.1, 0.5);
      side.normalize();
      const twigLength = length * between(r, 0.35, 0.55);
      const twigPoints = limb(at, side, twigLength, form.droop, 3, r);
      if (detail === "full") {
        parts.push(
          taperedTube(
            twigPoints,
            twigPoints.map((_, i) => Math.max(r0 * 0.4 * (1 - i / twigPoints.length), 0.004)),
            4,
          ),
        );
      }
      const clusters = Math.round(between(r, 5, 8) * form.leafDensity);
      for (let c = 0; c < clusters; c += 1) {
        const p =
          twigPoints[Math.min(1 + Math.floor(r() * twigPoints.length), twigPoints.length - 1)] ??
          at;
        const offset = new Vector3(
          between(r, -0.5, 0.5),
          between(r, -0.3, 0.4) - form.droop * 0.4,
          between(r, -0.5, 0.5),
        ).multiplyScalar(form.leafSize);
        const size = form.leafSize * between(r, 1.1, 1.7) * Math.min(1.1, 0.55 + height / 25);
        const pos = p.clone().add(offset);
        leaves.push(
          leafCard(pos, size, r),
          leafCard(pos, size * 0.9, r),
          leafCard(pos, size * 0.8, r),
        );
      }
    }
  }
  // A leader at the top so the crown is not flat.
  for (let c = 0; c < 4 * form.leafDensity; c += 1) {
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
  return { wood, leaves, roots, buttresses };
}
