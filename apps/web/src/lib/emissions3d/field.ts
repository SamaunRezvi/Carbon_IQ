import * as THREE from "three";
import { hillGeometry, headGeometry, HILL_STEP } from "./rice";

/** One fixed planting grid, partitioned for frustum culling. Integer bounds are
 * half-open so adjacent blocks never skip or duplicate a planting row. */
export function plantingGrid(side: number, inlet: boolean) {
  const half = side / 2;
  const edge = half - 0.36;
  const nx = Math.floor(edge / HILL_STEP.along);
  const nz = Math.floor(edge / HILL_STEP.across);
  const blocks: Float32Array[] = [];
  for (let i = -nx; i <= nx; i += 50) {
    for (let j = -nz; j <= nz; j += 40) {
      const maxX = Math.min(nx + 1, i + 50);
      const maxZ = Math.min(nz + 1, j + 40);
      const plants = new Float32Array((maxX - i) * (maxZ - j) * 4);
      let index = 0;
      for (let x = i; x < maxX; x++) {
        for (let z = j; z < maxZ; z++) {
          // Deterministic jitter and yaw keep the same hill in place through
          // the season and during camera movement.
          let h = Math.imul(x, 73856093) ^ Math.imul(z, 19349663);
          h = Math.imul(h ^ (h >>> 16), 0x45d9f3b);
          h ^= h >>> 16;
          const px = x * HILL_STEP.along + ((h & 255) / 255 - 0.5) * 0.052;
          const pz = z * HILL_STEP.across + (((h >>> 8) & 255) / 255 - 0.5) * 0.046;
          if (inlet && Math.abs(pz - half + 7) < 0.44 && px < -half + 16) continue;
          plants[index++] = px;
          plants[index++] = pz;
          plants[index++] = (((h >>> 16) & 255) * Math.PI) / 128;
          plants[index++] = (h >>> 24) / 255;
        }
      }
      if (index) blocks.push(plants.subarray(0, index));
    }
  }
  return blocks;
}

export function plantedField(leaf: THREE.Material, head: THREE.Material, light: boolean) {
  const group = new THREE.Group();
  const blades = [
    hillGeometry(3, light ? 10 : 13, 5),
    hillGeometry(3, 7, 2),
    hillGeometry(3, 4, 2),
  ] as const;
  const grain = headGeometry(5);
  const blocks: {
    centre: THREE.Vector3;
    plant: THREE.Mesh;
    seed: THREE.Mesh;
    levels: [
      THREE.InstancedBufferGeometry,
      THREE.InstancedBufferGeometry,
      THREE.InstancedBufferGeometry,
    ];
  }[] = [];
  let key = "";
  function clear() {
    group.clear();
    for (const block of blocks) {
      for (const g of block.levels) g.dispose();
      block.seed.geometry.dispose();
    }
    blocks.length = 0;
  }
  function plant(side: number, inlet: boolean) {
    const next = [side, inlet].join("/");
    if (next === key) return;
    clear();
    key = next;
    if (side <= 0) return;
    for (const data of plantingGrid(side, inlet)) {
      const positions = new THREE.InstancedBufferAttribute(data, 4);
      const centre = new THREE.Vector3(positions.getX(0) + 5, 0.8, positions.getY(0) + 5);
      const geometry = (model: THREE.BufferGeometry) => {
        const g = new THREE.InstancedBufferGeometry();
        for (const [name, attr] of Object.entries(model.attributes)) g.setAttribute(name, attr);
        g.setIndex(model.index);
        g.setAttribute("hill", positions);
        g.instanceCount = positions.count;
        g.boundingSphere = new THREE.Sphere(centre, 8.4);
        return g;
      };
      const levels: (typeof blocks)[number]["levels"] = [
        geometry(blades[0]),
        geometry(blades[1]),
        geometry(blades[2]),
      ];
      const plant = new THREE.Mesh(levels[0], leaf);
      const seed = new THREE.Mesh(geometry(grain), head);
      plant.receiveShadow = seed.receiveShadow = true;
      group.add(plant, seed);
      blocks.push({ centre, plant, seed, levels });
    }
  }
  return {
    group,
    plant,
    update(eye: THREE.Vector3, ripe: boolean) {
      for (const block of blocks) {
        const distance = eye.distanceTo(block.centre);
        const lod = distance < (light ? 12 : 17) ? 0 : distance < (light ? 29 : 46) ? 1 : 2;
        block.plant.geometry = block.levels[lod];
        block.seed.visible = ripe && distance < 26;
      }
    },
    dispose() {
      clear();
      for (const g of blades) g.dispose();
      grain.dispose();
    },
  };
}
