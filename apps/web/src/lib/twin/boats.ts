import * as THREE from "three";
import { between, rng } from "./random";

/**
 * Wooden country boats (dinghi) moored along the banks, as at the landings of the Moheshkhali
 * channel: a long, narrow, tarred hull whose ends sweep up, and on many a curved roof (chhoi) of
 * nipa thatch over the middle. Every boat is drawn.
 */

interface Disposable {
  dispose(): void;
}

export interface BoatOptions {
  readonly seed: number;
  readonly count: number;
  readonly inner: number;
  readonly outer: number;
  readonly water: number;
  readonly groundAt: (x: number, z: number) => number;
  /** Open water that the map shows, 0 to 1, where the site has a map. */
  readonly open?: (x: number, z: number) => number;
  readonly onCompile?: (shader: THREE.WebGLProgramParametersWithUniforms) => void;
}

export interface Boats {
  readonly group: THREE.Group;
  readonly disposables: Disposable[];
  /** Keeps the boats afloat on the tide, given the water level now. */
  update(level: number, time: number): void;
}

/** A hull one unit long along x, with its waterline near y 0. */
function hullGeometry(): THREE.BufferGeometry {
  const along = 28;
  const around = 12;
  const positions: number[] = [];
  const colours: number[] = [];
  const tar = new THREE.Color("#2e241c");
  const rail = new THREE.Color("#6e5a42");
  for (let i = 0; i <= along; i += 1) {
    const t = i / along;
    const width = 0.085 * Math.pow(Math.sin(Math.PI * t), 0.7);
    const depth = 0.075 * Math.pow(Math.sin(Math.PI * t), 0.5);
    // The ends sweep up well above the middle.
    const top = 0.04 + 0.1 * Math.pow(2 * t - 1, 4);
    for (let j = 0; j <= around; j += 1) {
      const a = (Math.PI * j) / around;
      positions.push(t - 0.5, top - depth * Math.sin(a), width * Math.cos(a));
      const c = Math.sin(a) < 0.18 ? rail : tar;
      colours.push(c.r, c.g, c.b);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < along; i += 1) {
    for (let j = 0; j < around; j += 1) {
      const a = i * (around + 1) + j;
      const b = a + around + 1;
      index.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** The chhoi: a half barrel of thatch over the middle of the hull. */
function roofGeometry(): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(0.07, 0.07, 0.3, 12, 1, true, 0, Math.PI);
  g.rotateZ(Math.PI / 2);
  g.translate(0, 0.045, 0);
  return g;
}

export function boats(o: BoatOptions): Boats {
  const r = rng(o.seed);
  const group = new THREE.Group();
  const hull = hullGeometry();
  const roof = roofGeometry();
  const wood = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.7,
    side: THREE.DoubleSide,
  });
  const thatch = new THREE.MeshStandardMaterial({
    color: "#8c7650",
    roughness: 1,
    side: THREE.DoubleSide,
  });
  if (o.onCompile !== undefined) {
    wood.onBeforeCompile = o.onCompile;
    thatch.onBeforeCompile = o.onCompile;
  }
  const disposables: Disposable[] = [hull, roof, wood, thatch];

  const deep = (x: number, z: number): boolean =>
    o.groundAt(x, z) < o.water - 0.2 && (o.open?.(x, z) ?? 1) > 0.3;
  // Moored boats lie along the bank, a few metres out, their keels clear of the mud.
  const spots: { x: number; z: number; heading: number; length: number }[] = [];
  for (let tries = 0; tries < o.count * 500 && spots.length < o.count; tries += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = Math.sqrt(between(r, o.inner * o.inner, o.outer * o.outer));
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!deep(x, z)) continue;
    // The nearest bank, looking out in rings.
    let bank: number | null = null;
    for (let reach = 4; reach <= 18 && bank === null; reach += 2) {
      for (let k = 0; k < 16 && bank === null; k += 1) {
        const b = (k / 16) * Math.PI * 2;
        if (o.groundAt(x + Math.cos(b) * reach, z + Math.sin(b) * reach) > o.water + 0.05) {
          bank = b;
        }
      }
    }
    if (bank === null) continue;
    const length = between(r, 7, 11);
    const heading = bank + Math.PI / 2 + between(r, -0.25, 0.25);
    const hx = Math.cos(heading) * length * 0.5;
    const hz = Math.sin(heading) * length * 0.5;
    if (!deep(x + hx, z + hz) || !deep(x - hx, z - hz)) continue;
    if (spots.some((s) => Math.hypot(s.x - x, s.z - z) < 4)) continue;
    spots.push({ x, z, heading, length });
  }

  const hulls = new THREE.InstancedMesh(hull, wood, Math.max(spots.length, 1));
  const roofs = new THREE.InstancedMesh(roof, thatch, Math.max(spots.length, 1));
  hulls.count = spots.length;
  let roofed = 0;
  const base: THREE.Matrix4[] = [];
  spots.forEach((s, i) => {
    // three.js turns +x towards -z for a positive angle about y.
    const m = new THREE.Matrix4().compose(
      new THREE.Vector3(s.x, 0, s.z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -s.heading),
      new THREE.Vector3(s.length, s.length, s.length),
    );
    base.push(m);
    hulls.setMatrixAt(i, m);
    hulls.setColorAt(i, new THREE.Color().setScalar(between(r, 0.85, 1.15)));
    if (r() < 0.6) {
      roofs.setMatrixAt(
        roofed,
        m.clone().multiply(new THREE.Matrix4().makeTranslation(between(r, -0.08, 0.08), 0, 0)),
      );
      roofed += 1;
    }
  });
  roofs.count = roofed;
  for (const mesh of [hulls, roofs]) {
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(mesh);
  }
  group.position.y = o.water;
  return {
    group,
    disposables,
    update(level, time) {
      // Afloat on the tide, with a slow, small bob.
      group.position.y = level + Math.sin(time * 0.9) * 0.015;
    },
  };
}
