import * as THREE from "three";
import { between, rng } from "./random";
import { shadeFoliage } from "./coverage";
import { frond, frondGeometry } from "./village";

/**
 * Nipa palms (golpata) on creek and river banks. Nipa has no trunk above ground: its fronds rise
 * straight from a creeping stem in the mud, steeply at first and arching out at the tips, and the
 * palms grow in clumps along the water. Every palm here is drawn.
 */

interface Disposable {
  dispose(): void;
}

export interface NipaOptions {
  readonly seed: number;
  readonly inner: number;
  readonly outer: number;
  readonly light: boolean;
  readonly groundAt: (x: number, z: number) => number;
  /** Where a clump can stand: low bank beside open water. */
  readonly bank: (x: number, z: number) => boolean;
  readonly onCompile?: (shader: THREE.WebGLProgramParametersWithUniforms) => void;
}

export function nipaStands(o: NipaOptions): { group: THREE.Group; disposables: Disposable[] } {
  const r = rng(o.seed);
  const group = new THREE.Group();
  const texture = frond(o.seed + 7);
  const material = new THREE.MeshStandardMaterial({
    map: texture,
    alphaTest: 0.4,
    side: THREE.DoubleSide,
    roughness: 0.55,
    color: "#c4d6a0",
  });
  const compile = o.onCompile;
  material.onBeforeCompile = (shader) => {
    shadeFoliage(shader);
    compile?.(shader);
  };
  const geometry = frondGeometry();

  // Clump centres along the banks, a few metres apart.
  const clumps: THREE.Vector2[] = [];
  const want = o.light ? 110 : 280;
  for (let tries = 0; tries < want * 40 && clumps.length < want; tries += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = Math.sqrt(between(r, o.inner * o.inner, o.outer * o.outer));
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!o.bank(x, z)) continue;
    if (clumps.some((c) => Math.hypot(c.x - x, c.y - z) < 4)) continue;
    clumps.push(new THREE.Vector2(x, z));
  }

  const matrices: THREE.Matrix4[] = [];
  const colours: THREE.Color[] = [];
  const up = new THREE.Vector3(0, 1, 0);
  const side = new THREE.Vector3(0, 0, 1);
  for (const c of clumps) {
    const plants = Math.floor(between(r, 1, 4));
    for (let p = 0; p < plants; p += 1) {
      const x = c.x + between(r, -1.4, 1.4);
      const z = c.y + between(r, -1.4, 1.4);
      const base = new THREE.Vector3(x, o.groundAt(x, z) - 0.15, z);
      const fronds = Math.floor(between(r, 6, 10));
      const length = between(r, 4, 6.5);
      const turn = between(r, 0, Math.PI * 2);
      for (let k = 0; k < fronds; k += 1) {
        const yaw = turn + (k / fronds) * Math.PI * 2 + between(r, -0.35, 0.35);
        // Steep from the mud; the older outer fronds lean further out.
        const pitch = between(r, 0.75, 1.25);
        const q = new THREE.Quaternion()
          .setFromAxisAngle(up, yaw)
          .multiply(new THREE.Quaternion().setFromAxisAngle(side, pitch));
        const s = length * between(r, 0.75, 1.05);
        matrices.push(new THREE.Matrix4().compose(base, q, new THREE.Vector3(s, s, s * 1.1)));
        const shade = between(r, 0.72, 1.02);
        colours.push(new THREE.Color(shade * 0.96, shade, shade * 0.88));
      }
    }
  }
  const disposables: Disposable[] = [texture, material, geometry];
  if (matrices.length > 0) {
    const mesh = new THREE.InstancedMesh(geometry, material, matrices.length);
    matrices.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
      mesh.setColorAt(i, colours[i] ?? new THREE.Color(1, 1, 1));
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(mesh);
  }
  return { group, disposables };
}
