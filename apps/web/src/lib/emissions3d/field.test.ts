import * as THREE from "three";
import { expect, it } from "vitest";
import { plantedField, plantingGrid } from "./field";
import { HILL_STEP } from "./rice";

it.each([20, 63.25, 100])(
  "plants every row across a %sm plot, including partial blocks",
  (side) => {
    const nx = Math.floor((side / 2 - 0.36) / HILL_STEP.along);
    const nz = Math.floor((side / 2 - 0.36) / HILL_STEP.across);
    const hits = new Uint8Array((2 * nx + 1) * (2 * nz + 1));
    for (const data of plantingGrid(side, false)) {
      const hills = new THREE.BufferAttribute(data, 4);
      for (let i = 0; i < hills.count; i++) {
        const x = Math.round(hills.getX(i) / HILL_STEP.along) + nx;
        const z = Math.round(hills.getY(i) / HILL_STEP.across) + nz;
        const slot = x * (2 * nz + 1) + z;
        hits[slot] = (hits[slot] ?? 0) + 1;
      }
    }
    expect(hits.every((n) => n === 1)).toBe(true);
  },
);

it("retains all planted positions through zoom, rotation and ripening", () => {
  const leaf = new THREE.MeshBasicMaterial();
  const head = new THREE.MeshBasicMaterial();
  const field = plantedField(leaf, head, false);
  field.plant(20, true);
  const rows = () =>
    field.group.children
      .filter(
        (obj): obj is THREE.Mesh<THREE.InstancedBufferGeometry> =>
          obj instanceof THREE.Mesh && obj.material === leaf && obj.visible,
      )
      .map((obj) => obj.geometry.getAttribute("hill"));
  const planted = rows();
  expect(planted.length).toBeGreaterThan(0);
  for (const x of [0, -35, 120]) {
    field.update(new THREE.Vector3(x, 2, 0), x > 0);
    const visible = rows();
    expect(visible.length).toBe(planted.length);
    expect(visible.every((attr, i) => attr === planted[i])).toBe(true);
  }
  field.plant(0, false);
  expect(rows()).toHaveLength(0);
  field.dispose();
  leaf.dispose();
  head.dispose();
});
