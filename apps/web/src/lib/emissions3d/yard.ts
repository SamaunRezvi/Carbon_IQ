import * as THREE from "three";
import { between, rng } from "../twin/random";
import type { KilnModel } from "./kiln";
import type { Kit } from "./kit";
import { box, merge, metreUV, mound, solid, tint } from "./shapes";
import { dryingRows } from "./sizes";

/**
 * The brickfield yard round the kiln (drying rows, fired stacks, coal, clay, the workers' huts),
 * rebuilt for each kiln; the countryside beyond is in country.ts. All of it is drawn: it shows
 * what a brickfield on farmland in the dry season looks like, not any real place.
 */

interface Disposable {
  dispose(): void;
}

export type YardAnchor = "hacks" | "stacks" | "coal";

export interface Site {
  readonly group: THREE.Group;
  readonly anchors: Partial<Record<YardAnchor, THREE.Vector3>>;
  dispose(): void;
}

/** A two-wheeled handcart of the kind that carries clay and green bricks across the yard. */
function cart(
  x: number,
  z: number,
  turn: number,
  wood: THREE.BufferGeometry[],
  iron: THREE.BufferGeometry[],
): void {
  const at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
  const piece = (g: THREE.BufferGeometry, list: THREE.BufferGeometry[]): void => {
    g.applyMatrix4(at);
    list.push(g);
  };
  piece(box(1.5, 0.12, 1.0, 0, 0.62, 0), wood);
  piece(box(1.5, 0.28, 0.06, 0, 0.74, 0.5), wood);
  piece(box(1.5, 0.28, 0.06, 0, 0.74, -0.5), wood);
  // Shafts run forward to the handle.
  piece(box(1.4, 0.07, 0.07, 1.4, 0.55, 0.42), wood);
  piece(box(1.4, 0.07, 0.07, 1.4, 0.55, -0.42), wood);
  for (const side of [-1, 1]) {
    const tyre = new THREE.TorusGeometry(0.6, 0.045, 6, 22);
    tyre.translate(-0.1, 0.62, side * 0.62);
    piece(tyre, iron);
    for (let k = 0; k < 6; k += 1) {
      const spoke = new THREE.BoxGeometry(0.03, 1.15, 0.03);
      spoke.rotateZ((k / 6) * Math.PI);
      spoke.translate(-0.1, 0.62, side * 0.62);
      piece(spoke, iron);
    }
  }
}

/** The clay mixer (pug mill): an upright drum, a belt-driven flywheel and its diesel engine. */
function pugMill(
  x: number,
  z: number,
  steel: THREE.BufferGeometry[],
  iron: THREE.BufferGeometry[],
): void {
  const drum = new THREE.CylinderGeometry(0.45, 0.45, 1.3, 16);
  drum.translate(x, 1.0, z);
  steel.push(drum);
  iron.push(box(1.4, 0.35, 1.0, x, 0, z));
  const wheel = new THREE.TorusGeometry(0.7, 0.05, 6, 26);
  wheel.translate(x + 1.1, 1.0, z);
  iron.push(wheel);
  for (let k = 0; k < 5; k += 1) {
    const spoke = new THREE.BoxGeometry(0.05, 1.35, 0.05);
    spoke.rotateZ((k / 5) * Math.PI);
    spoke.translate(x + 1.1, 1.0, z);
    iron.push(spoke);
  }
  const shaft = new THREE.CylinderGeometry(0.05, 0.05, 1.3, 8);
  shaft.rotateZ(Math.PI / 2);
  shaft.translate(x + 0.55, 1.0, z);
  iron.push(shaft);
  steel.push(box(0.9, 0.7, 0.6, x + 2.4, 0, z));
}

/** A rigid truck of the kind that hauls bricks from the kilns: cab, painted wooden body, wheels. */
export function truck(
  x: number,
  z: number,
  turn: number,
  paint: THREE.BufferGeometry[],
  body: THREE.BufferGeometry[],
  dark: THREE.BufferGeometry[],
  glass: THREE.BufferGeometry[],
): void {
  const at = new THREE.Matrix4().makeRotationY(turn).setPosition(x, 0, z);
  const piece = (g: THREE.BufferGeometry, list: THREE.BufferGeometry[]): void => {
    g.applyMatrix4(at);
    list.push(g);
  };
  piece(box(7.4, 0.3, 1.1, 0, 0.75, 0), dark);
  piece(box(1.9, 1.5, 2.3, 2.75, 1.0, 0), paint);
  piece(box(1.5, 0.5, 2.25, 2.6, 2.5, 0), paint);
  piece(box(0.05, 0.75, 1.9, 3.71, 1.75, 0), glass);
  // The open body: a floor and painted wooden sides, loaded with bricks.
  piece(box(5.2, 0.12, 2.4, -0.9, 1.05, 0), body);
  piece(box(5.2, 1.0, 0.08, -0.9, 1.17, 1.16), body);
  piece(box(5.2, 1.0, 0.08, -0.9, 1.17, -1.16), body);
  piece(box(0.08, 1.0, 2.4, -3.46, 1.17, 0), body);
  piece(box(0.08, 1.2, 2.4, 1.66, 1.17, 0), body);
  for (const [wx, wz] of [
    [2.7, 1.0],
    [2.7, -1.0],
    [-1.6, 1.0],
    [-1.6, -1.0],
    [-2.6, 1.0],
    [-2.6, -1.0],
  ] as const) {
    const wheel = new THREE.CylinderGeometry(0.5, 0.5, 0.32, 16);
    wheel.rotateX(Math.PI / 2);
    wheel.translate(wx, 0.5, wz);
    piece(wheel, dark);
  }
}

/** The brickfield round the kiln, laid out from how far the kiln reaches. */
export function buildSite(kit: Kit, model: KilnModel, bricks: number, light: boolean): Site {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const disposables: Disposable[] = [];
  const r = rng(Math.round(bricks / 1000) + model.layout.plan.length);
  const { reach } = model;
  const front = reach.front + 7;

  const add = (g: THREE.BufferGeometry, material: THREE.Material, casts = true): void => {
    geometries.push(g);
    group.add(solid(new THREE.Mesh(g, material), casts && !light));
  };
  const own = <T extends THREE.Material>(m: T): T => {
    disposables.push(m);
    return m;
  };
  const wood = own(new THREE.MeshStandardMaterial({ color: "#7b5a3e", roughness: 0.9 }));
  const paint = own(new THREE.MeshStandardMaterial({ color: "#2f6b5a", roughness: 0.55 }));
  const bodyPaint = own(new THREE.MeshStandardMaterial({ color: "#c98a2e", roughness: 0.7 }));
  const dark = own(new THREE.MeshStandardMaterial({ color: "#1d1c1a", roughness: 0.8 }));
  const glass = own(
    new THREE.MeshStandardMaterial({ color: "#20282c", roughness: 0.08, metalness: 0.2 }),
  );
  const plaster = own(new THREE.MeshStandardMaterial({ color: "#d9d2c0", roughness: 0.92 }));
  const tinWall = kit.sheet.clone();
  tinWall.color = new THREE.Color(0.55, 0.5, 0.46);
  own(tinWall);

  // Green bricks drying in long rows (hacks): more rows for more bricks, drawn, not counted.
  const rows = dryingRows(bricks);
  const hackParts: THREE.BufferGeometry[] = [];
  const blockA = Math.min(rows, 12);
  const rowLength = 38;
  const ax = 8 + rowLength / 2;
  for (let k = 0; k < rows; k += 1) {
    const inA = k < blockA;
    const x = inA ? ax : -reach.x + 6 + rowLength / 2;
    const z = front + 1 + (inA ? k : k - blockA + 8) * 1.9;
    // The newest row is still being built.
    const height = k === rows - 1 ? between(r, 0.4, 0.7) : between(r, 0.95, 1.1);
    const length = k === rows - 1 ? rowLength * between(r, 0.4, 0.7) : rowLength;
    hackParts.push(box(length, height, 0.6, x - (rowLength - length) / 2, 0, z));
  }
  if (hackParts.length > 0) add(merge(hackParts), kit.hack);

  // Freshly moulded bricks laid flat in rows to dry before they are stacked.
  const laid = new THREE.PlaneGeometry(30, 12);
  laid.rotateX(-Math.PI / 2);
  laid.translate(-reach.x + 21, 0.035, front + 6);
  add(metreUV(laid), kit.moulded, false);

  // Clay brought from the pit, heaped by the mixers, and the coal for the season.
  const clayX = -reach.x - 12;
  add(mound(7, 2.4, clayX, front + 9, 3, 0.2), kit.clay);
  add(mound(4.5, 1.8, clayX + 6, front + 15, 4, 0.22), kit.clay);
  add(mound(7, 3.6, -reach.x - 14, -8, 7, 0.14), kit.coal);
  add(mound(4, 2.2, -reach.x - 6, 5, 9, 0.14), kit.coal);
  const steelParts: THREE.BufferGeometry[] = [];
  const ironParts: THREE.BufferGeometry[] = [];
  const woodParts: THREE.BufferGeometry[] = [];
  pugMill(clayX + 4, front + 3, steelParts, ironParts);
  pugMill(clayX - 5, front + 15, steelParts, ironParts);

  // Handcarts left where they were last used.
  for (let k = 0; k < 6; k += 1) {
    cart(
      between(r, -reach.x, reach.x * 0.6),
      front + between(r, -1.5, 3),
      between(r, 0, Math.PI * 2),
      woodParts,
      ironParts,
    );
  }

  // The pit the clay is dug from: a sheet of water inside banks of the spoil thrown up round it.
  const pit = { x: -reach.x - 30, z: -30, w: 26, d: 17 };
  const water = new THREE.PlaneGeometry(pit.w, pit.d);
  water.rotateX(-Math.PI / 2);
  water.translate(pit.x, 0.05, pit.z);
  const pitWater = own(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.11, 0.1, 0.07),
      roughness: 0.06,
      metalness: 0,
    }),
  );
  add(metreUV(water), pitWater, false);
  const spoil = kit.clay.clone();
  spoil.color = new THREE.Color(0.92, 0.78, 0.64);
  own(spoil);
  const banks: THREE.BufferGeometry[] = [];
  const edge = 2 * (pit.w + pit.d);
  for (let t = 0; t < edge; t += 4.5) {
    let x: number;
    let z: number;
    if (t < pit.w) {
      x = pit.x - pit.w / 2 + t;
      z = pit.z - pit.d / 2 - 2;
    } else if (t < pit.w + pit.d) {
      x = pit.x + pit.w / 2 + 2;
      z = pit.z - pit.d / 2 + (t - pit.w);
    } else if (t < 2 * pit.w + pit.d) {
      x = pit.x + pit.w / 2 - (t - pit.w - pit.d);
      z = pit.z + pit.d / 2 + 2;
    } else {
      x = pit.x - pit.w / 2 - 2;
      z = pit.z + pit.d / 2 - (t - 2 * pit.w - pit.d);
    }
    banks.push(mound(between(r, 3, 4.5), between(r, 1.1, 1.9), x, z, 20 + t, 0.3));
  }
  add(merge(banks), spoil);

  // Fired bricks stacked for sale beyond the far end of the kiln, in blocks with lanes between.
  const stacks: THREE.BufferGeometry[] = [];
  const count = Math.min(48, Math.max(6, Math.round(rows * 2)));
  const cols = 4;
  const baseX = reach.x + 8;
  for (let k = 0; k < count; k += 1) {
    const c = k % cols;
    const row = Math.floor(k / cols);
    const h = between(r, 1.4, 1.9);
    const g = box(4.2, h, 1.6, baseX + c * 5.2, 0, -16 + row * 2.6);
    const shade = between(r, 0.82, 1.08);
    stacks.push(tint(g, new THREE.Color(shade, shade * between(r, 0.95, 1), shade * 0.97)));
  }
  add(merge(stacks), kit.stack);

  // A truck backed up to the stacks, half loaded.
  const paintParts: THREE.BufferGeometry[] = [];
  const bodyParts: THREE.BufferGeometry[] = [];
  const darkParts: THREE.BufferGeometry[] = [];
  const glassParts: THREE.BufferGeometry[] = [];
  const truckX = baseX + cols * 5.2 + 6;
  truck(truckX, -6, Math.PI / 2, paintParts, bodyParts, darkParts, glassParts);
  const load = box(2.2, 0.7, 4.6, truckX, 1.11, -6 - 0.9);
  add(tint(load, new THREE.Color(1, 1, 1)), kit.stack);

  // Workers' line houses behind the kiln: low corrugated iron walls and roofs, doors in a row,
  // and the owner's office of plastered brick.
  const walls: THREE.BufferGeometry[] = [];
  const roofs: THREE.BufferGeometry[] = [];
  const doors: THREE.BufferGeometry[] = [];
  const hz = -(reach.back + 16);
  for (let k = 0; k < 3; k += 1) {
    const x = -34 + k * 26;
    const z = hz - k * 1.5;
    walls.push(box(22, 2.2, 4.2, x, 0, z));
    add(box(22.6, 0.18, 5.9, x, 0, z + 0.65), kit.brick);
    ironParts.push(box(23.2, 0.16, 0.13, x, 2.04, z + 3.7));
    for (let i = 0; i <= 6; i++) {
      woodParts.push(box(0.11, 2.17, 0.11, x - 10.8 + i * 3.6, 0, z + 3.7));
      woodParts.push(box(0.12, 0.12, 1.7, x - 10.8 + i * 3.6, 2.1, z + 2.95));
    }
    const roof = new THREE.PlaneGeometry(23.2, 6.6);
    roof.rotateX(-Math.PI / 2 + 0.14);
    roof.translate(x, 2.59, z + 0.56);
    roofs.push(metreUV(roof));
    for (let d = 0; d < 6; d += 1) {
      const door = new THREE.PlaneGeometry(0.85, 1.75);
      door.translate(x - 9 + d * 3.6, 0.88, z + 2.11);
      doors.push(door);
      doors.push(new THREE.PlaneGeometry(0.95, 0.65).translate(x - 7.8 + d * 3.6, 1.36, z + 2.11));
      for (let j = 0; j < 4; j++)
        ironParts.push(box(0.04, 0.69, 0.05, x - 8.1 + d * 3.6 + 0.2 * j, 1.02, z + 2.14));
    }
  }
  add(merge(walls), tinWall);
  add(merge(roofs), kit.sheet);
  add(merge(doors), kit.hole, false);
  const officeX = reach.x + 18;
  const officeZ = hz + 4;
  add(box(8, 3, 5, officeX, 0, officeZ), plaster);
  add(box(8.6, 0.25, 5.6, officeX, 3, officeZ), kit.concrete);
  const officeDoor = new THREE.PlaneGeometry(1, 2);
  officeDoor.translate(officeX - 1.5, 1, officeZ + 2.51);
  const officeWindow = new THREE.PlaneGeometry(1.4, 1);
  officeWindow.translate(officeX + 1.8, 1.5, officeZ + 2.51);
  add(merge([officeDoor, officeWindow]), kit.hole, false);

  // Bring the supply line down to the works, with slack between the poles.
  const wires: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const x = -58 + 23 * i;
    woodParts.push(box(0.17, 7.4, 0.17, x, 0, hz + 6), box(0.13, 0.14, 1.6, x, 6.9, hz + 6));
    for (const dz of [-0.62, 0.62]) {
      steelParts.push(box(0.12, 0.26, 0.12, x, 7.03, hz + 6 + dz));
      if (i === 0) continue;
      const path = new THREE.QuadraticBezierCurve3(
        new THREE.Vector3(x - 23, 7.22, hz + 6 + dz),
        new THREE.Vector3(x - 11.5, 5.8, hz + 6 + dz),
        new THREE.Vector3(x, 7.22, hz + 6 + dz),
      );
      wires.push(new THREE.TubeGeometry(path, 10, 0.023, 4));
    }
  }
  add(merge(wires), dark, false);
  if (steelParts.length > 0) add(merge(steelParts), kit.steel);
  if (ironParts.length > 0) add(merge(ironParts), kit.iron);
  if (woodParts.length > 0) add(merge(woodParts), wood);
  add(merge(paintParts), paint);
  add(merge(bodyParts), bodyPaint);
  add(merge(darkParts), dark);
  add(merge(glassParts), glass, false);

  return {
    group,
    anchors: {
      hacks: new THREE.Vector3(ax, 1.6, front + 1 + Math.min(rows, 12) * 1.2),
      stacks: new THREE.Vector3(baseX + 7.8, 2.4, -16 + Math.ceil(count / cols) * 1.3),
      coal: new THREE.Vector3(-reach.x - 14, 3.8, -8),
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
