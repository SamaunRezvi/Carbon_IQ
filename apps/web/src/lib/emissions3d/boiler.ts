import * as THREE from "three";
import type { Fuel } from "@carbon-iq/simulator/emissions";
import { between, rng } from "../twin/random";
import type { KilnAssets } from "./assets";
import { buildCountry } from "./country";
import { createKit, weather } from "./kit";
import { fittings, pavement } from "./works";
import { bar, box, merge, metreUV, mound, solid } from "./shapes";
import { plumeAmount } from "./sizes";
import { createPlume, WIND } from "./smoke";
import { createStage, type OnScreen as Placed } from "./stage";
import { puffTexture } from "./textures";
import { truck } from "./yard";

/**
 * The factory boiler in 3D: a garment factory compound on the edge of the farmland, its boiler
 * house with a packaged shell boiler, the steel stack, the steam line to the factory and the fuel
 * store of the chosen fuel. No source at hand sizes a factory boiler in Bangladesh, so every size
 * is drawn. The plume's amount follows the simulated emission; its shade is drawn.
 */

export type BoilerLabel = "plume" | "stack" | "boiler" | "fuel" | "steam" | "factory";
export type BoilerOnScreen = Placed<BoilerLabel>;

export interface BoilerState {
  readonly fuel: Fuel;
  /** The boiler's simulated emission, t CO2e a year, at the published values. */
  readonly tonnes: number;
}

export interface BoilerViewOptions {
  readonly assets: KilnAssets;
  readonly light: boolean;
  readonly reducedMotion: boolean;
  readonly onFrame: (labels: readonly BoilerOnScreen[]) => void;
}

export interface BoilerView {
  show(state: BoilerState): void;
  frame(): void;
  snapshot(): Promise<Blob>;
  overview(): void;
  dispose(): void;
}

/** Where things stand in the compound, in metres from its centre. */
const PLAN = {
  factory: { x: -16, z: -24, w: 66, d: 22, floors: 4, storey: 3.8 },
  house: { x: 34, z: 8, w: 20, d: 13, eaves: 7.5 },
  stack: { x: 49, z: 8, height: 30, radius: 0.65 },
  fuel: { x: 34, z: 36 },
  wall: { halfX: 64, halfZ: 46, height: 2.4 },
} as const;

/** Plastered floors with bands of windows, as on the multi-storey factories round Dhaka. */
function facadeTexture(seed: number): THREE.CanvasTexture {
  const w = 512;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  const r = rng(seed);
  ctx.fillStyle = "rgb(214, 206, 188)";
  ctx.fillRect(0, 0, w, h);
  // Rain stains running down from the slab edges.
  for (let i = 0; i < 90; i += 1) {
    const x = between(r, 0, w);
    const g = ctx.createLinearGradient(0, 0, 0, between(r, 30, 120));
    g.addColorStop(0, "rgba(90, 84, 70, 0.35)");
    g.addColorStop(1, "rgba(90, 84, 70, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, between(r, 0, 20), between(r, 2, 8), 120);
  }
  // One storey per tile: a slab band, then a strip of windows with frames.
  ctx.fillStyle = "rgba(160, 150, 130, 0.9)";
  ctx.fillRect(0, 0, w, 18);
  for (let x = 8; x < w; x += 64) {
    ctx.fillStyle = "rgb(58, 70, 74)";
    ctx.fillRect(x, 70, 52, 120);
    ctx.fillStyle = "rgba(170, 190, 196, 0.5)";
    ctx.fillRect(x + 3, 73, 22, 56);
    ctx.fillStyle = "rgb(235, 232, 222)";
    ctx.fillRect(x + 25, 70, 3, 120);
    ctx.fillRect(x, 128, 52, 3);
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  return t;
}

/** A horizontal cylinder along x, centred on its axis at the given point. */
function drum(
  radius: number,
  length: number,
  x: number,
  y: number,
  z: number,
  sides = 24,
): THREE.BufferGeometry {
  const g = new THREE.CylinderGeometry(radius, radius, length, sides);
  g.rotateZ(Math.PI / 2);
  g.translate(x, y, z);
  return metreUV(g);
}

/** A pipe through a list of points, as straight runs. */
function pipe(points: readonly THREE.Vector3[], radius: number): THREE.BufferGeometry[] {
  const parts: THREE.BufferGeometry[] = [];
  for (let i = 0; i + 1 < points.length; i += 1) {
    const a = points[i];
    const b = points[i + 1];
    if (a === undefined || b === undefined) continue;
    parts.push(bar(a, b, radius, 10));
    if (i > 0)
      parts.push(metreUV(new THREE.SphereGeometry(radius, 12, 8).translate(a.x, a.y, a.z)));
  }
  return parts;
}

export function createBoilerView(host: HTMLElement, options: BoilerViewOptions): BoilerView {
  const { assets, light } = options;
  const stage = createStage(host, {
    sky: assets.sky,
    light,
    reducedMotion: options.reducedMotion,
    label: "Drawn 3D view of a factory boiler house; drag to turn it",
    shadowReach: 70,
    minDistance: 3,
    maxDistance: 420,
  });
  const { scene, camera } = stage;
  const kit = createKit(assets, stage.sharp);
  const world = buildCountry({
    earth: kit.earth,
    leaves: assets.leaves,
    bark: assets.bark,
    light,
    keepClear: 120,
  });
  // The trodden ground just outside the compound wall.
  world.setYard(0, PLAN.wall.halfX + 6, PLAN.wall.halfZ + 6);
  scene.add(world.group);

  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const made = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };
  const facadeMap = facadeTexture(3);
  facadeMap.repeat.set(1 / 8, 1 / PLAN.factory.storey);
  facadeMap.anisotropy = stage.sharp;
  textures.push(facadeMap);
  const facade = made(new THREE.MeshStandardMaterial({ map: facadeMap, roughness: 0.92 }));
  const plaster = made(new THREE.MeshStandardMaterial({ color: "#d7d0bf", roughness: 0.95 }));
  const pad = made(kit.concrete.clone());
  pad.map = kit.earth.map;
  pad.color.setRGB(1.8, 1.8, 1.73);
  const apron = kit.concrete.clone();
  // Weathered concrete, darkened by tyres and spilt oil.
  apron.color.setRGB(1.9, 1.9, 1.9);
  pavement(apron, kit.earth);
  made(apron);
  // Aluminium cladding over the boiler's insulation.
  const cladding = made(
    new THREE.MeshStandardMaterial({ color: "#c9ccce", roughness: 0.35, metalness: 0.8 }),
  );
  const framePaint = made(
    new THREE.MeshStandardMaterial({ color: "#274d59", metalness: 0.44, roughness: 0.51 }),
  );
  const signal = made(new THREE.MeshStandardMaterial({ color: "#ae391e", roughness: 0.51 }));
  const burner = made(new THREE.MeshStandardMaterial({ color: "#2f5f9a", roughness: 0.5 }));
  // Gas pipes are painted yellow.
  const gasPaint = made(new THREE.MeshStandardMaterial({ color: "#d9b21f", roughness: 0.55 }));
  const tankPaint = made(new THREE.MeshStandardMaterial({ color: "#8a8f8c", roughness: 0.6 }));
  const oilTank = made(new THREE.MeshStandardMaterial({ color: "#2a2826", roughness: 0.7 }));
  const panel = made(new THREE.MeshStandardMaterial({ color: "#c7c2b0", roughness: 0.6 }));
  const stackSteel = made(
    new THREE.MeshStandardMaterial({ color: "#8a8780", roughness: 0.7, metalness: 0.2 }),
  );
  const truckPaint = made(new THREE.MeshStandardMaterial({ color: "#2f6b5a", roughness: 0.55 }));
  const truckBody = made(new THREE.MeshStandardMaterial({ color: "#c98a2e", roughness: 0.7 }));
  const tyre = made(new THREE.MeshStandardMaterial({ color: "#1d1c1a", roughness: 0.8 }));
  const glass = made(
    new THREE.MeshStandardMaterial({ color: "#20282c", roughness: 0.08, metalness: 0.2 }),
  );
  for (const m of [
    plaster,
    facade,
    framePaint,
    cladding,
    stackSteel,
    gasPaint,
    panel,
    burner,
    tankPaint,
    oilTank,
  ])
    weather(m, kit.earth.map);
  const ash = kit.clay.clone();
  ash.color = new THREE.Color(0.75, 0.74, 0.72);
  made(ash);

  // Fixed buildings: everything but the fuel store is the same for every fuel.
  const fixed = new THREE.Group();
  const fixedGeometries: THREE.BufferGeometry[] = [];
  const parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  const put = (m: THREE.Material, g: THREE.BufferGeometry): void => {
    const list = parts.get(m);
    if (list === undefined) parts.set(m, [g]);
    else list.push(g);
  };
  const flush = (group: THREE.Group, into: THREE.BufferGeometry[], casts: boolean): void => {
    for (const [m, list] of parts) {
      const g = merge(list);
      into.push(g);
      group.add(solid(new THREE.Mesh(g, m), casts && m !== apron));
    }
    parts.clear();
  };

  // The paved compound and its wall, with a gate on the road side.
  {
    const { halfX, halfZ, height } = PLAN.wall;
    const ground = new THREE.PlaneGeometry(halfX * 2, halfZ * 2);
    ground.rotateX(-Math.PI / 2);
    ground.translate(0, 0.03, 0);
    put(apron, metreUV(ground));
    const t = 0.25;
    put(plaster, box(halfX * 2, height, t, 0, 0, -halfZ));
    put(plaster, box(t, height, halfZ * 2, -halfX, 0, 0));
    put(plaster, box(t, height, halfZ * 2, halfX, 0, 0));
    // The front wall leaves a gate 9 m wide.
    const gate = 9;
    const side = halfX - gate / 2;
    put(plaster, box(side, height, t, -halfX + side / 2, 0, halfZ));
    put(plaster, box(side, height, t, halfX - side / 2, 0, halfZ));
    put(kit.iron, box(gate, 2.1, 0.06, 0, 0, halfZ + 0.3));
  }

  // The factory: a reinforced concrete frame of four storeys with a water tank on the roof.
  {
    const f = PLAN.factory;
    const height = f.floors * f.storey;
    put(facade, box(f.w, height, f.d, f.x, 0, f.z));
    put(kit.concrete, box(f.w + 0.6, 0.35, f.d + 0.6, f.x, height, f.z));
    put(kit.concrete, box(6, 2.2, 4, f.x + f.w / 2 - 8, height + 0.35, f.z));
    put(plaster, box(4, 3, 4, f.x - f.w / 2 + 6, height + 0.35, f.z));
    const door = new THREE.PlaneGeometry(4, 3.2);
    door.translate(f.x + 10, 1.6, f.z + f.d / 2 + 0.02);
    put(kit.hole, door);
    const front = f.z + f.d / 2;
    for (const side of [-1, 1]) {
      const edge = f.x + side * (f.w / 2);
      for (let k = 0; k <= f.floors; k++) {
        const y = k * f.storey;
        put(kit.concrete, box(0.96, 0.21, f.d + 1.8, edge + side * 0.4, y, f.z));
        put(kit.concrete, box(f.w + 0.1, 0.21, 1.0, f.x, y, f.z + side * (f.d / 2 + 0.41)));
        put(framePaint, box(f.w + 0.1, 0.17, 0.18, f.x, y - 0.14, f.z + side * (f.d / 2 + 0.68)));
      }
      for (let i = 0; i <= 4; i++)
        put(plaster, box(0.65, height, 0.38, edge, 0, f.z - f.d / 2 + (i * f.d) / 4));
      for (let i = 0; i <= 11; i++)
        put(
          plaster,
          box(0.43, height, 0.54, f.x - f.w / 2 + (i * f.w) / 11, 0, f.z + (side * f.d) / 2),
        );
    }
    // Service stair tower, fire riser and rooftop ventilators.
    const tx = f.x + f.w / 2 - 3.8;
    for (const dx of [-3.3, 3.3]) {
      for (const dz of [0.48, 2.9])
        put(framePaint, box(0.18, height, 0.18, tx + dx, 0, front + dz));
    }
    for (let k = 0; k < f.floors; k++) {
      const py = k * f.storey;
      for (const sign of [-1, 1]) {
        const z = front + 1.69 - sign * 0.56;
        const base = py + (sign === 1 ? 0 : f.storey / 2);
        put(framePaint, box(1.32, 0.18, 2.82, tx - sign * 2.66, base, front + 1.69));
        for (let n = 0; n < 11; n++)
          put(
            kit.steel,
            box(0.39, 0.088, 1.12, tx + sign * (n - 5) * 0.37, base + ((n + 1) * f.storey) / 22, z),
          );
        for (const rise of [0, 1])
          put(
            rise ? signal : framePaint,
            bar(
              new THREE.Vector3(tx - sign * 2.05, base + rise, z + 0.53),
              new THREE.Vector3(tx + sign * 2.05, base + rise + f.storey / 2, z + 0.53),
              rise ? 0.047 : 0.09,
            ),
          );
        for (let j = 0; j <= 4; j++)
          put(
            signal,
            box(0.044, 1, 0.044, tx + sign * (j - 2), base + (j * f.storey) / 8, z + 0.53),
          );
      }
    }
    put(
      signal,
      bar(
        new THREE.Vector3(tx - 3.66, 0, front + 0.49),
        new THREE.Vector3(tx - 3.66, height + 0.28, front + 0.49),
        0.1,
      ),
    );
    for (let i = 0; i < 6; i++) {
      const x = f.x - 23 + i * 8;
      put(framePaint, box(2.8, 0.26, 2.75, x, height + 0.31, f.z + 6));
      put(
        kit.steel,
        new THREE.CylinderGeometry(0.82, 0.99, 1.54, 16).translate(x, height + 1.22, f.z + 6),
      );
      put(kit.iron, new THREE.ConeGeometry(1.26, 0.52, 16).translate(x, height + 2.2, f.z + 6));
    }
    put(framePaint, box(9, 0.22, 3.2, f.x + 10, 3.49, front + 1.6));
    for (const dx of [-4, 4])
      put(framePaint, box(0.17, 3.49, 0.17, f.x + 10 + dx, 0, front + 2.96));
  }

  // The boiler house: a steel portal frame, open at the sides for air, under a sheet roof.
  const h = PLAN.house;
  {
    for (const sx of [-1, 1]) {
      for (let k = 0; k <= 3; k += 1) {
        const x = h.x + (k / 3 - 0.5) * h.w - (k === 1 ? 4.56 : 0);
        const z = h.z + (sx * h.d) / 2;
        put(framePaint, box(0.22, h.eaves, 0.3, x, 0, z));
        for (const dx of [-0.14, 0.14]) put(framePaint, box(0.055, h.eaves, 0.39, x + dx, 0, z));
        put(kit.concrete, box(0.62, 0.57, 0.66, x, 0, z));
        for (let i = 0; i < 4; i++)
          put(i % 2 ? tyre : gasPaint, box(0.39, 0.18, 0.43, x, 0.57 + i * 0.18, z));
        put(
          framePaint,
          bar(new THREE.Vector3(x, 5.48, z), new THREE.Vector3(x, 7.13, z - 1.6 * sx), 0.12),
        );
        put(framePaint, bar(new THREE.Vector3(x, 7.5, z), new THREE.Vector3(x, 8.72, h.z), 0.11));
        put(framePaint, box(0.19, 0.17, h.d / 2, x, 7, h.z + (sx * h.d) / 4));
        for (let i = 0; i < 6; i++) {
          const za = h.z + (sx * h.d * i) / 12;
          const zb = h.z + (sx * h.d * (i + 1)) / 12;
          const y = (j: number) => (j % 2 === 1 ? 7.11 : 8.65 - j * 0.19);
          put(
            framePaint,
            bar(new THREE.Vector3(x, y(i), za), new THREE.Vector3(x, y(i + 1), zb), 0.058),
          );
        }
      }
    }
    for (const sx of [-1, 1]) {
      const roof = new THREE.PlaneGeometry(h.w + 1.2, h.d / 2 + 0.8);
      roof.rotateX(-Math.PI / 2);
      roof.rotateX(sx * 0.18);
      roof.translate(h.x, h.eaves + 0.7, h.z + (sx * (h.d / 2 + 0.8)) / 2);
      put(kit.sheet, metreUV(roof));
      const z = h.z + sx * (h.d / 2 + 0.72);
      put(framePaint, box(h.w + 1.33, 0.48, 0.12, h.x, h.eaves - 0.44, z));
      put(kit.steel, box(h.w + 1.36, 0.087, 0.18, h.x, h.eaves - 0.46, z));
      for (let j = 0; j <= 4; j++)
        put(framePaint, box(h.w + 1.2, 0.124, 0.095, h.x, 8.68 - j * 0.29, h.z + sx * j * 1.6));
    }
    // A low brick wall along the back, and the floor slab.
    put(kit.brick, box(h.w, 1.2, 0.25, h.x, 0, h.z - h.d / 2));
    put(pad, box(h.w, 0.15, h.d, h.x, 0, h.z));
  }

  // The boiler: a packaged three-pass shell boiler on saddles, burner at the front, the smoke box
  // at the back joined to the stack by a duct.
  const boilerY = 1.75;
  const shellR = 1.3;
  const shellL = 6.2;
  const bx = h.x - 1;
  const bz = h.z + 1.5;
  {
    fittings(
      put,
      kit,
      {
        frame: framePaint,
        yellow: gasPaint,
        red: signal,
        jacket: cladding,
        dial: panel,
        black: tyre,
      },
      bx,
      boilerY,
      bz,
      shellR,
      shellL,
    );
    put(cladding, drum(shellR, shellL, bx, boilerY, bz, 32));
    for (const k of [-1, 1]) {
      put(kit.steel, box(0.4, boilerY - 0.4, 2.2, bx + k * (shellL / 2 - 0.8), 0.15, bz));
    }
    // Burner housing and fan at the front end.
    put(burner, box(1.0, 1.4, 1.4, bx - shellL / 2 - 0.5, boilerY - 0.7, bz));
    put(burner, drum(0.4, 0.6, bx - shellL / 2 - 1.3, boilerY, bz, 16));
    put(kit.iron, drum(shellR * 1.02, 0.12, bx - shellL / 2, boilerY, bz, 32));
    // Smoke box, the flue duct and its rise to the stack.
    put(kit.steel, box(0.9, 2.4, 2.4, bx + shellL / 2 + 0.45, boilerY - 1.2, bz));
    put(
      stackSteel,
      box(
        PLAN.stack.x - (bx + shellL / 2 + 0.9),
        0.9,
        0.9,
        (PLAN.stack.x + bx + shellL / 2 + 0.9) / 2,
        boilerY + 0.6,
        bz,
      ),
    );
    put(
      stackSteel,
      box(
        0.9,
        0.9,
        bz - PLAN.stack.z + 0.45,
        PLAN.stack.x,
        boilerY + 0.6,
        (bz + PLAN.stack.z) / 2 + 0.225,
      ),
    );
    for (let x = bx + 4.5; x < PLAN.stack.x; x += 1.84) {
      put(kit.steel, box(0.09, 1.0, 1.0, x, boilerY + 0.55, bz));
      put(framePaint, box(0.12, boilerY + 0.55, 0.16, x, 0, bz));
    }
    // Steam stop valve and header on top.
    put(kit.iron, drum(0.15, 4, bx, boilerY + shellR + 0.45, bz, 12));
    for (const k of [-1, 1]) {
      const riser = new THREE.CylinderGeometry(0.1, 0.1, 0.5, 10);
      riser.translate(bx + k * 1.4, boilerY + shellR + 0.2, bz);
      put(kit.iron, metreUV(riser));
    }
    // Feed water tank on its stand, and the control panel.
    put(tankPaint, drum(0.8, 3, h.x + 5, 3.5, h.z - 3.5, 20));
    put(kit.steel, box(3, 2.7, 1.2, h.x + 5, 0.15, h.z - 3.5));
    put(panel, box(1.6, 2, 0.5, h.x - 7, 0.15, h.z - 4.5));
    for (let i = 0; i < 3; i++) {
      const px = h.x - 7.5 + i * 0.48;
      put(framePaint, box(0.4, 0.27, 0.05, px, 1.55, h.z - 4.23));
      for (let j = 0; j < 3; j++)
        put(
          i === j ? signal : framePaint,
          box(0.095, 0.095, 0.066, px - 0.15 + j * 0.15, 1.31, h.z - 4.22),
        );
      for (let j = 0; j < 6; j++)
        put(kit.steel, box(0.34, 0.028, 0.065, px, 0.34 + j * 0.066, h.z - 4.22));
    }
    // The pipe rack carries the return line beneath the steam main.
    for (let i = 0; i < 3; i++) {
      const px = bx + (i - 1) * 0.42;
      put(
        i === 0 ? signal : cladding,
        bar(
          new THREE.Vector3(px, 4.59, bz - 2),
          new THREE.Vector3(px, 4.59, PLAN.factory.z + 3),
          0.081,
        ),
      );
      put(
        kit.steel,
        bar(new THREE.Vector3(px, 4.59, bz - 2), new THREE.Vector3(px, 2.25, bz - 2), 0.09),
      );
      put(
        kit.steel,
        bar(
          new THREE.Vector3(px, 4.59, PLAN.factory.z + 3),
          new THREE.Vector3(PLAN.factory.x + PLAN.factory.w / 2, 4.59, PLAN.factory.z + 3),
          0.086,
        ),
      );
    }
    for (let i = 0; i < 4; i++) {
      const x = h.x + 5.3 + i * 0.74,
        z = h.z + 3.61;
      put(
        i === 0 ? signal : framePaint,
        new THREE.CylinderGeometry(0.31, 0.31, 0.9, 20).translate(x, 0.6, z),
      );
      for (const py of [0.26, 0.97])
        put(kit.steel, new THREE.CylinderGeometry(0.319, 0.319, 0.05, 20).translate(x, py, z));
    }
  }

  // The stack: welded steel, on a concrete base, with a ladder and a platform near the top.
  const s = PLAN.stack;
  const mouth = new THREE.Vector3(s.x, s.height, s.z);
  {
    put(kit.concrete, box(2.4, 0.8, 2.4, s.x, 0, s.z));
    const shaft = new THREE.CylinderGeometry(
      s.radius * 0.92,
      s.radius * 1.15,
      s.height - 0.8,
      24,
      1,
      true,
    );
    shaft.translate(s.x, 0.8 + (s.height - 0.8) / 2, s.z);
    put(stackSteel, metreUV(shaft));
    const stackRadius = (y: number) => s.radius * (1.15 - (0.23 * (y - 0.8)) / (s.height - 0.8));
    for (let i = 0; i < 5; i++) {
      const y = s.height - 1.2 - i * 2;
      put(
        i % 2 ? plaster : signal,
        new THREE.CylinderGeometry(
          stackRadius(y) + 0.01,
          stackRadius(y - 2) + 0.01,
          2,
          32,
          1,
          true,
        ).translate(s.x, y - 1, s.z),
      );
    }
    for (const py of [9, s.height - 4]) {
      const deck = new THREE.RingGeometry(s.radius * 0.9, 1.58, 36);
      put(framePaint, deck.rotateX(-Math.PI / 2).translate(s.x, py, s.z));
      for (const dy of [0.55, 1.04])
        put(
          gasPaint,
          new THREE.TorusGeometry(1.52, 0.039, 6, 32)
            .rotateX(Math.PI / 2)
            .translate(s.x, py + dy, s.z),
        );
      for (let k = 0; k < 12; k++) {
        const a = (k * Math.PI) / 6;
        const x = s.x + Math.cos(a) * 1.52,
          z = s.z + Math.sin(a) * 1.52;
        put(gasPaint, box(0.044, 1.05, 0.044, x, py, z));
        put(
          framePaint,
          bar(new THREE.Vector3(s.x, py - 1.6, s.z), new THREE.Vector3(x, py, z), 0.057),
        );
      }
    }
    for (const dx of [-0.26, 0.26]) put(kit.iron, box(0.05, 26, 0.06, s.x + dx, 0.9, s.z + 1.0));
    for (let i = 0; i < 83; i++) {
      const y = 1.12 + i * 0.31;
      put(kit.steel, box(0.56, 0.035, 0.045, s.x, y, s.z + 1));
      if (i % 5 === 0)
        put(
          gasPaint,
          new THREE.TorusGeometry(0.46, 0.033, 5, 18)
            .rotateX(Math.PI / 2)
            .translate(s.x, y, s.z + 1),
        );
    }
    // Soot round the lip.
    const lip = new THREE.CylinderGeometry(s.radius * 0.95, s.radius * 0.95, 1.2, 24, 1, true);
    lip.translate(s.x, s.height - 0.6, s.z);
    put(kit.coal, metreUV(lip));
  }

  // The steam line, lagged and clad, on a pipe rack to the factory.
  const steamEnd = new THREE.Vector3(PLAN.factory.x + PLAN.factory.w / 2, 5, PLAN.factory.z + 4);
  {
    const start = new THREE.Vector3(bx, boilerY + shellR + 0.45, bz);
    const route = [
      start,
      new THREE.Vector3(bx, 5, bz),
      new THREE.Vector3(bx, 5, steamEnd.z),
      steamEnd,
    ];
    for (const g of pipe(route, 0.16)) put(cladding, g);
    for (let z = bz - 2; z > steamEnd.z; z -= 5) {
      put(kit.steel, box(0.2, 5 - 0.2, 0.2, bx, 0, z));
      put(kit.steel, box(1.2, 0.15, 0.2, bx, 4.8, z));
    }
  }

  // A truck at the gate.
  {
    const paint: THREE.BufferGeometry[] = [];
    const bodyParts: THREE.BufferGeometry[] = [];
    const dark: THREE.BufferGeometry[] = [];
    const glassParts: THREE.BufferGeometry[] = [];
    truck(8, -5, 0.45, paint, bodyParts, dark, glassParts);
    truck(-14, PLAN.wall.halfZ - 9, 0.2, paint, bodyParts, dark, glassParts);
    for (const g of paint) put(truckPaint, g);
    for (const g of bodyParts) put(truckBody, g);
    for (const g of dark) put(tyre, g);
    for (const g of glassParts) put(glass, g);
  }
  flush(fixed, fixedGeometries, true);
  scene.add(fixed);

  // The fuel store, rebuilt when the fuel changes.
  let store: THREE.Group | null = null;
  const storeGeometries: THREE.BufferGeometry[] = [];
  let fuelAt = new THREE.Vector3(PLAN.fuel.x, 4, PLAN.fuel.z);
  const buildStore = (fuel: Fuel): void => {
    if (store !== null) {
      scene.remove(store);
      for (const g of storeGeometries) g.dispose();
      storeGeometries.length = 0;
    }
    const group = new THREE.Group();
    const { x, z } = PLAN.fuel;
    const feedTo = new THREE.Vector3(bx - shellL / 2 - 1.3, boilerY, bz);
    if (fuel === "natural-gas") {
      // The regulating and metering station inside its fence, and the yellow line to the burner.
      put(pad, box(10, 0.2, 6, x, 0, z));
      for (let k = 0; k < 3; k += 1) {
        const filter = new THREE.CylinderGeometry(0.35, 0.35, 1.8, 16);
        filter.translate(x - 3 + k * 1.6, 1.1, z - 1);
        put(gasPaint, metreUV(filter));
        const px = x - 3 + k * 1.6;
        for (const dy of [0.43, 1.78, 2.0]) {
          put(kit.iron, new THREE.CylinderGeometry(0.38, 0.38, 0.068, 16).translate(px, dy, z - 1));
        }
        put(
          gasPaint,
          new THREE.SphereGeometry(0.35, 18, 8).scale(1, 0.5, 1).translate(px, 2, z - 1),
        );
        put(
          gasPaint,
          bar(new THREE.Vector3(px, 1.42, z - 1), new THREE.Vector3(px, 1.42, z + 1), 0.093),
        );
        put(
          gasPaint,
          bar(new THREE.Vector3(px, 0.77, z + 1), new THREE.Vector3(px, 1.45, z + 1), 0.093),
        );
        put(
          kit.iron,
          bar(new THREE.Vector3(px, 1.39, z + 0.25), new THREE.Vector3(px, 1.83, z + 0.25), 0.035),
        );
        put(
          signal,
          new THREE.TorusGeometry(0.176, 0.021, 6, 16)
            .rotateX(Math.PI / 2)
            .translate(px, 1.81, z + 0.25),
        );
      }
      for (const g of pipe(
        [new THREE.Vector3(x - 4.5, 0.8, z + 1), new THREE.Vector3(x + 4.5, 0.8, z + 1)],
        0.12,
      ))
        put(gasPaint, g);
      for (const g of pipe(
        [new THREE.Vector3(x - 4.5, 0.8, z - 1), new THREE.Vector3(x + 4.5, 0.8, z - 1)],
        0.12,
      ))
        put(gasPaint, g);
      put(kit.steel, box(1.2, 1.4, 0.8, x + 3, 0.2, z + 1.8));
      // Chain-link fence, drawn as posts and a fine mesh.
      for (const sign of [-1, 1]) {
        put(
          gasPaint,
          bar(
            new THREE.Vector3(x + 4.5 * sign, 0.8, z - 1),
            new THREE.Vector3(x + 4.5 * sign, 0.8, z + 1),
            0.12,
          ),
        );
        for (const dy of [0.37, 1.15, 2.13]) {
          put(framePaint, box(12, 0.044, 0.056, x, dy, z + 4 * sign));
          put(framePaint, box(0.056, 0.044, 8, x + sign * 6, dy, z));
        }
        for (let j = 1; j < 40; j++)
          put(kit.steel, box(0.017, 1.77, 0.018, x - 6 + j * 0.3, 0.37, z + 4 * sign));
        for (let j = 1; j < 26; j++)
          put(kit.steel, box(0.017, 1.77, 0.018, x + 6 * sign, 0.37, z - 4 + j * 0.3));
      }
      for (let k = 0; k <= 6; k += 1) {
        put(kit.steel, box(0.08, 2.2, 0.08, x - 6 + k * 2, 0, z - 4));
        put(kit.steel, box(0.08, 2.2, 0.08, x - 6 + k * 2, 0, z + 4));
      }
      for (const g of pipe(
        [
          new THREE.Vector3(x - 4.5, 0.8, z),
          new THREE.Vector3(feedTo.x, 0.8, z),
          new THREE.Vector3(feedTo.x, 0.8, feedTo.z),
          feedTo,
        ],
        0.09,
      )) {
        put(gasPaint, g);
      }
      // Support the supply line on low concrete sleepers between the two pads.
      for (let pz = feedTo.z + 1.8; pz < z - 0.5; pz += 3) {
        put(pad, box(0.53, 0.25, 0.31, feedTo.x, 0, pz));
        put(framePaint, box(0.1, 0.49, 0.1, feedTo.x, 0.25, pz));
        put(kit.steel, box(0.33, 0.049, 0.13, feedTo.x, 0.685, pz));
        put(kit.iron, new THREE.TorusGeometry(0.1, 0.015, 6, 16).translate(feedTo.x, 0.8, pz));
      }
      fuelAt = new THREE.Vector3(x, 3.2, z);
    } else if (fuel === "diesel") {
      // A horizontal storage tank on saddles inside a brick bund, and a small day tank indoors.
      put(kit.brick, box(12, 0.9, 0.3, x, 0, z - 4));
      put(kit.brick, box(12, 0.9, 0.3, x, 0, z + 4));
      put(kit.brick, box(0.3, 0.9, 8, x - 6, 0, z));
      put(kit.brick, box(0.3, 0.9, 8, x + 6, 0, z));
      put(tankPaint, drum(1.5, 8, x, 2.0, z, 32));
      for (const dx of [-4, 4])
        put(
          tankPaint,
          new THREE.SphereGeometry(1.5, 32, 18).scale(0.32, 1, 1).translate(x + dx, 2, z),
        );
      for (let i = -3; i <= 3; i++) put(framePaint, drum(1.521, 0.063, x + i, 2, z, 32));
      put(framePaint, new THREE.CylinderGeometry(0.46, 0.46, 0.3, 20).translate(x, 3.51, z));
      for (const k of [-1, 1]) put(kit.concrete, box(0.6, 0.9, 2.4, x + k * 2.8, 0, z));
      put(tankPaint, drum(0.5, 1.6, h.x - 6, 2.6, h.z + 4.5, 16));
      for (const dx of [-0.5, 0.5])
        put(framePaint, box(0.12, 2.17, 0.66, h.x - 6 + dx, 0.15, h.z + 4.5));
      for (const g of pipe(
        [new THREE.Vector3(x - 4, 1, z), new THREE.Vector3(feedTo.x, 1, z), feedTo],
        0.05,
      ))
        put(kit.iron, g);
      fuelAt = new THREE.Vector3(x, 4.2, z);
    } else if (fuel === "furnace-oil") {
      // Two upright tanks of heavy oil, stained black, with a stair, inside a bund.
      put(kit.brick, box(18, 1.0, 0.3, x, 0, z - 6));
      put(kit.brick, box(18, 1.0, 0.3, x, 0, z + 6));
      put(kit.brick, box(0.3, 1.0, 12, x - 9, 0, z));
      put(kit.brick, box(0.3, 1.0, 12, x + 9, 0, z));
      for (const k of [-1, 1]) {
        const tank = new THREE.CylinderGeometry(3, 3, 6, 32);
        tank.translate(x + k * 4.2, 3, z);
        put(oilTank, metreUV(tank));
        for (let i = 1; i <= 5; i++)
          put(
            kit.steel,
            new THREE.TorusGeometry(3, 0.043, 6, 32)
              .rotateX(Math.PI / 2)
              .translate(x + k * 4.2, i * 1.18, z),
          );
        const roof = new THREE.ConeGeometry(3.05, 0.6, 32);
        roof.translate(x + k * 4.2, 6.3, z);
        put(oilTank, metreUV(roof));
      }
      for (const sign of [-1, 1]) {
        const tx = x + sign * 4.2;
        for (const dx of [-0.29, 0.29])
          put(framePaint, box(0.051, 6.67, 0.056, tx + dx, 0, z + 3.17));
        for (let i = 1; i < 21; i++) put(kit.steel, box(0.6, 0.04, 0.048, tx, i * 0.3, z + 3.17));
        put(
          kit.iron,
          bar(new THREE.Vector3(tx, 0.6, z - 2.8), new THREE.Vector3(tx, 0.6, z - 4.1), 0.11),
        );
        put(
          kit.iron,
          bar(new THREE.Vector3(tx, 0.6, z - 4.1), new THREE.Vector3(x - 1, 0.6, z - 4.1), 0.11),
        );
      }
      for (const g of pipe(
        [new THREE.Vector3(x - 1, 0.6, z - 4.1), new THREE.Vector3(feedTo.x, 0.6, z - 4.1), feedTo],
        0.08,
      ))
        put(kit.iron, g);
      fuelAt = new THREE.Vector3(x, 7.6, z);
    } else {
      // Coal under an open shed, a hopper and inclined conveyor to the stoker, and the ash heap.
      put(kit.coal, mound(5.5, 2.6, x - 2, z, 31, 0.16));
      put(kit.coal, mound(3.5, 1.8, x + 5, z + 1, 32, 0.16));
      for (const [px, pz] of [
        [-8, -5],
        [8, -5],
        [-8, 5],
        [8, 5],
      ] as const) {
        put(framePaint, box(0.25, 5.3 - pz * Math.tan(0.08), 0.25, x + px, 0, z + pz));
      }
      const roof = new THREE.PlaneGeometry(17, 11);
      roof.rotateX(-Math.PI / 2 + 0.08);
      roof.translate(x, 5.3, z);
      put(kit.sheet, metreUV(roof));
      for (const dz of [-5, 5]) {
        put(framePaint, box(16.65, 0.2, 0.22, x, 5.1 - dz * Math.tan(0.08), z + dz));
      }
      const hopper = new THREE.Vector3(feedTo.x - 2.7, 3.48, feedTo.z - 0.5);
      put(
        stackSteel,
        new THREE.CylinderGeometry(0.92, 0.26, 1.75, 4)
          .rotateY(Math.PI / 4)
          .translate(hopper.x, 2.65, hopper.z),
      );
      for (const dx of [-0.53, 0.53])
        put(framePaint, box(0.1, 3.25, 0.11, hopper.x + dx, 0, hopper.z));
      put(kit.iron, bar(new THREE.Vector3(hopper.x, 1.83, hopper.z), feedTo, 0.21));
      for (const g of pipe([new THREE.Vector3(x - 7.5, 0.6, z - 2), hopper], 0.35))
        put(kit.iron, g);
      put(ash, mound(2.4, 1.2, h.x + 9, h.z + 6, 33, 0.2));
      fuelAt = new THREE.Vector3(x, 6.4, z);
    }
    flush(group, storeGeometries, true);
    scene.add(group);
    store = group;
  };

  const puff = puffTexture(9);
  const plume = createPlume({
    texture: puff,
    max: light ? 120 : 240,
    startSize: 1.4,
    endSize: 14,
    life: 14,
    rise: 4.2,
    sun: stage.sun,
  });
  plume.setSources([mouth], s.radius * 0.5);
  // The shade is drawn, not measured: no source at hand gives it for these fuels.
  plume.setDarkness(0.12);
  scene.add(plume.mesh);
  let amount = 0;
  let shown: Fuel | null = null;

  const frame = (instant: boolean): void => {
    const aim = new THREE.Vector3(bx, 3.17, bz);
    // Frame the drum through the open bay without backing into the fuel shed.
    const distance = THREE.MathUtils.clamp(12 + camera.aspect * 4.8, 15.7, 21.9);
    const direction = new THREE.Vector3(-0.44, 0.14, 0.9).normalize();
    stage.fly(aim.clone().addScaledVector(direction, distance), aim, instant);
  };

  const overview = (): void => {
    const aim = new THREE.Vector3(23, 10.4, 9);
    const across = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const from = new THREE.Vector3(-0.45, 0.27, 0.85).normalize();
    stage.fly(aim.clone().addScaledVector(from, Math.max(78, 36 / across)), aim, false);
  };

  const labelPoint = (id: BoilerLabel): THREE.Vector3 | undefined => {
    switch (id) {
      case "plume":
        return amount > 0
          ? mouth
              .clone()
              .addScaledVector(WIND, 3)
              .add(new THREE.Vector3(0, 8, 0))
          : undefined;
      case "stack":
        return mouth.clone().add(new THREE.Vector3(0, 0.8, 0));
      case "boiler":
        return new THREE.Vector3(bx, boilerY + shellR + 1.1, bz);
      case "fuel":
        return fuelAt;
      case "steam":
        return new THREE.Vector3(bx, 5.6, (bz + steamEnd.z) / 2);
      case "factory":
        return new THREE.Vector3(
          PLAN.factory.x + 12,
          PLAN.factory.floors * PLAN.factory.storey + 3,
          PLAN.factory.z,
        );
    }
  };
  const IDS: readonly BoilerLabel[] = ["stack", "plume", "boiler", "fuel", "steam", "factory"];

  stage.onTick((delta, now) => {
    if (!options.reducedMotion) world.update(now);
    plume.update(delta, camera, options.reducedMotion);
    const points: [BoilerLabel, THREE.Vector3][] = [];
    for (const id of IDS) {
      const at = labelPoint(id);
      if (at !== undefined) points.push([id, at]);
    }
    options.onFrame(stage.project(points));
  });

  let first = true;
  return {
    show(next) {
      if (next.fuel !== shown) {
        buildStore(next.fuel);
        shown = next.fuel;
      }
      amount = plumeAmount(next.tonnes);
      plume.setRate(amount * (light ? 8 : 16));
      if (first) {
        frame(true);
        first = false;
      }
      stage.start();
    },
    overview,
    snapshot: stage.snapshot,
    frame() {
      frame(false);
    },
    dispose() {
      for (const g of fixedGeometries) g.dispose();
      for (const g of storeGeometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      plume.dispose();
      puff.dispose();
      world.dispose();
      kit.dispose();
      stage.dispose();
    },
  };
}
