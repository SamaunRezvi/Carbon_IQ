import * as THREE from "three";
import { between, rng } from "../twin/random";
import { bar, box, merge, metreUV, solid } from "./shapes";
import type { Kit } from "./kit";

/** Fixed objects on the headland. They move together when the field area
 * changes, so scrubbing the season never rebuilds the pump or the bank. */
export function irrigation(kit: Kit, water: THREE.Material, light: boolean) {
  const group = new THREE.Group();
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const add = (material: THREE.Material, ...pieces: THREE.BufferGeometry[]) => {
    const list = parts.get(material) ?? [];
    list.push(...pieces);
    parts.set(material, list);
  };
  const wood = new THREE.MeshStandardMaterial({ color: "#765130", roughness: 0.94 });
  const paint = new THREE.MeshStandardMaterial({
    color: "#306c68",
    roughness: 0.47,
    metalness: 0.23,
  });
  const walls = kit.sheet.clone();
  walls.color.set("#779395");
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  add(kit.brick, box(3.25, 0.32, 2.75, 0.21, 0, 0));
  add(kit.concrete, box(3.3, 0.09, 2.8, 0.21, 0.32, 0));
  add(walls, box(0.08, 1.93, 2.36, -1.2, 0.41, 0));
  for (const sign of [-1, 1]) {
    add(walls, box(2.5, 1.82, 0.07, 0, 0.41, sign * 1.15));
    add(
      wood,
      box(3.72, 0.15, 0.12, 0.42, 2.18, sign * 1.18),
      box(2.58, 0.08, 0.08, 0, 0.46, sign * 1.2),
    );
    for (const x of [-1.23, 1.21, 2.04]) {
      add(wood, box(0.11, 2.34, 0.11, x, 0, sign * 1.18));
    }
    add(wood, bar(v(2.03, 1.78, sign * 1.18), v(1.6, 2.24, sign * 1.18), 0.047));
    const roof = new THREE.PlaneGeometry(3.86, 1.66);
    roof.rotateX(-Math.PI / 2 + sign * 0.34).translate(0.39, 2.46, sign * 0.77);
    add(kit.sheet, metreUV(roof));
    for (const x of [-1.4, 0.25, 2.22]) {
      add(wood, bar(v(x, 2.67, 0), v(x, 2.14, sign * 1.53), 0.061));
    }
    add(wood, box(3.86, 0.09, 0.07, 0.39, 2.12, sign * 1.54));
  }
  add(kit.steel, box(3.91, 0.065, 0.12, 0.39, 2.73, 0));
  // Weatherboards, a louvred window and a sliding sheet door.
  add(walls, box(0.065, 1.8, 0.67, 1.22, 0.42, -0.82));
  add(kit.hole, box(0.95, 0.77, 0.06, -0.17, 1.08, 1.18));
  for (let i = 0; i < 6; i++) add(wood, box(1.04, 0.055, 0.1, -0.17, 1.06 + i * 0.15, 1.22));
  add(wood, box(0.1, 1.91, 0.1, 1.2, 0.41, -0.47));
  // Pump casing, motor fins, belt wheel, outlet elbow and bolted collars.
  add(
    paint,
    box(1.05, 0.72, 0.71, 0.91, 0.52, 0.27),
    bar(v(0.4, 0.82, 0), v(1.53, 0.82, 0), 0.36, 24),
  );
  add(
    kit.iron,
    box(1.4, 0.13, 1, 0.9, 0.41, 0.22),
    bar(v(1.21, 0.88, 0.7), v(1.21, 0.88, 0.88), 0.38, 24),
  );
  for (let i = 0; i < 7; i++) add(kit.steel, box(0.08, 0.55, 0.025, 1.45, 0.62, 0.14 + i * 0.069));
  add(
    paint,
    bar(v(1.36, 0.91, 0), v(1.36, 1.38, 0), 0.115, 16),
    bar(v(1.36, 1.33, 0), v(2.96, 1.33, 0), 0.107, 18),
  );
  add(kit.steel, bar(v(2.89, 1.36, 0), v(2.89, 1.07, 0), 0.11, 18));
  for (const dx of [1.61, 1.69, 2.7])
    add(kit.iron, bar(v(dx, 1.33, 0), v(dx + 0.045, 1.33, 0), 0.162, 16));
  // Open brick distribution box, its lower overflow and the water inside.
  for (const sign of [-1, 1]) {
    add(kit.brick, box(1.44, 0.83, 0.17, 3.04, 0, sign * 0.65));
    add(kit.concrete, box(1.48, 0.055, 0.19, 3.04, 0.83, sign * 0.65));
    add(kit.brick, box(0.16, 0.83, 0.41, 3.69, 0, sign * 0.39));
  }
  add(kit.brick, box(0.15, 0.83, 1.14, 2.4, 0, 0), box(0.15, 0.54, 0.39, 3.69, 0, 0));
  add(water, box(1.24, 0.025, 1.14, 3.07, 0.58, 0));
  // A sluice plate in the notch holds the water in the box; it lifts by its handle to let
  // water out to the field.
  add(kit.steel, box(0.04, 0.37, 0.4, 3.66, 0.53, 0));
  for (const sign of [-1, 1]) add(kit.iron, box(0.1, 0.46, 0.035, 3.66, 0.5, sign * 0.205));
  add(kit.iron, bar(v(3.66, 0.89, -0.1), v(3.66, 0.99, -0.1), 0.012, 8));
  add(kit.iron, bar(v(3.66, 0.89, 0.1), v(3.66, 0.99, 0.1), 0.012, 8));
  add(kit.iron, bar(v(3.66, 0.99, -0.11), v(3.66, 0.99, 0.11), 0.014, 8));
  add(kit.concrete, box(0.69, 0.065, 0.39, 3.91, 0.485, 0));
  // Grass clumps and scattered reeds at the water's edge, in one mesh.
  const r = rng(718);
  const grass = new THREE.MeshStandardMaterial({
    vertexColors: true,
    side: THREE.DoubleSide,
    roughness: 0.95,
  });
  const blades: number[] = [],
    colors: number[] = [];
  for (let i = 0; i < (light ? 720 : 1600); i++) {
    const bank = i % 3 === 0;
    const x = bank ? between(r, 2.92, 3.46) : between(r, -6, 2.9);
    const z = between(r, -19, 7);
    if (z > -1.6 && z < 1.6 && x > -1.8) continue;
    const h = between(r, 0.09, 0.5) * (0.86 + Math.sin(z * 1.65) * 0.31);
    for (let j = 0; j < 11; j++) {
      const a = r() * Math.PI * 2;
      const dx = Math.cos(a),
        dz = Math.sin(a);
      const y = bank ? 0.25 : 0.0;
      const reach = between(r, 0.12, 0.71);
      const shade = between(r, 0.4, 1.22);
      blades.push(
        x + 0.029 * dz,
        y,
        z - 0.029 * dx,
        x - 0.029 * dz,
        y,
        z + 0.029 * dx,
        x + h * reach * dx,
        y + h * between(r, 0.5, 1.09),
        z + h * reach * dz,
      );
      colors.push(0.03, 0.048, 0.009, 0.04, 0.067, 0.01, 0.33 * shade, 0.44 * shade, 0.075 * shade);
    }
  }
  const clumps = new THREE.BufferGeometry();
  clumps.setAttribute("position", new THREE.Float32BufferAttribute(blades, 3));
  clumps.setAttribute("color", new THREE.Float32BufferAttribute(colors, 3));
  clumps.computeVertexNormals();
  add(grass, clumps);
  const geometries: THREE.BufferGeometry[] = [];
  for (const [material, list] of parts) {
    const g = merge(list);
    geometries.push(g);
    group.add(solid(new THREE.Mesh(g, material), material !== water && material !== grass));
  }
  return {
    group,
    dispose() {
      for (const g of geometries) g.dispose();
      for (const m of [wood, paint, walls, grass]) m.dispose();
    },
  };
}
