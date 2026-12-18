import * as THREE from "three";
import type { Kiln } from "@carbon-iq/simulator/emissions";
import { fbm } from "../twin/noise";
import { between, rng } from "../twin/random";
import type { Kit } from "./kit";
import { LAYOUT, type KilnLayout } from "./sizes";
import {
  bank,
  bar,
  tint,
  box,
  merge,
  metreUV,
  ringSolid,
  solid,
  trackLength,
  trackPoint,
  type Track,
} from "./shapes";

/**
 * The kiln itself: its body, chimney and the holes coal is fed through. Lengths, widths and
 * chimney heights come from LAYOUT (cited there); trench widths, wall heights, hole spacing and
 * the place of the fire are drawn.
 */

export type Anchor = "chimney" | "holes" | "fan" | "roof" | "cars";

export interface KilnModel {
  readonly group: THREE.Group;
  readonly layout: KilnLayout;
  /** Centre of the chimney mouth and its inner radius, where the smoke leaves. */
  readonly mouth: THREE.Vector3;
  readonly mouthRadius: number;
  /** Open stoking holes over the fire, where thin smoke rises. */
  readonly vents: readonly THREE.Vector3[];
  readonly anchors: Partial<Record<Anchor, THREE.Vector3>>;
  /** How far the kiln and its chimney reach: along x each way, and towards +z and -z. */
  readonly reach: { readonly x: number; readonly front: number; readonly back: number };
  dispose(): void;
}

/** Collects pieces by material and joins each material's pieces into one mesh. */
class Parts {
  private readonly byMaterial = new Map<THREE.Material, THREE.BufferGeometry[]>();
  add(material: THREE.Material, g: THREE.BufferGeometry): void {
    const list = this.byMaterial.get(material);
    if (list === undefined) this.byMaterial.set(material, [g]);
    else list.push(g);
  }
  build(group: THREE.Group, geometries: THREE.BufferGeometry[]): void {
    for (const [material, list] of this.byMaterial) {
      const g = merge(list);
      geometries.push(g);
      group.add(solid(new THREE.Mesh(g, material)));
    }
    this.byMaterial.clear();
  }
}

const smoothstep = (a: number, b: number, x: number): number => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

interface Chimney {
  readonly mouth: THREE.Vector3;
  readonly mouthRadius: number;
  readonly baseRadius: number;
}

/**
 * A tapering brick chimney on a square plinth, blackened towards the top, with iron rungs up one
 * side and concrete bands. Its proportions are drawn; its height is the layout's.
 */
function chimney(parts: Parts, kit: Kit, height: number, x: number, y: number, z: number): Chimney {
  const rb = THREE.MathUtils.clamp(height * 0.064, 1.52, 2.45);
  const rt = rb * 0.55;
  const radiusAt = (t: number): number => rt + (rb - rt) * Math.pow(1 - t, 1.25);
  const rows = Math.ceil(height / 0.6);
  const profile: THREE.Vector2[] = [];
  for (let i = 0; i <= rows; i += 1) {
    const t = i / rows;
    profile.push(new THREE.Vector2(radiusAt(t), t * height));
  }
  // Corbelled cap, then down the inside of the flue.
  profile.push(new THREE.Vector2(rt + 0.22, height + 0.05));
  profile.push(new THREE.Vector2(rt + 0.22, height + 0.55));
  profile.push(new THREE.Vector2(rt - 0.2, height + 0.55));
  profile.push(new THREE.Vector2(rt - 0.2, height - 1.4));
  const shaft = new THREE.LatheGeometry(profile, 48);
  const p = shaft.attributes.position;
  const uvs = shaft.attributes.uv;
  if (p !== undefined && uvs !== undefined) {
    const colours = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 1) {
      const px = p.getX(i);
      const py = p.getY(i);
      const pz = p.getZ(i);
      const r = Math.hypot(px, pz);
      const angle = Math.atan2(pz, px);
      uvs.setXY(i, uvs.getX(i) * Math.PI * 2 * r, py);
      const t = py / height;
      // Smoke blackens the top; rain carries soot down in streaks; the foot takes splashed mud.
      const streak = smoothstep(0.55, 0.8, fbm(angle * 3.2 + 10, t * 2.5, 3, 5));
      const soot = Math.min(
        0.92,
        smoothstep(0.72, 1, t) * 0.88 + streak * smoothstep(0.35, 0.95, t) * 0.55,
      );
      const mud = smoothstep(0.05, 0, py / 6) * 0.25;
      const v = (1 - soot) * (1 - mud);
      colours[i * 3] = v;
      colours[i * 3 + 1] = v * 0.97;
      colours[i * 3 + 2] = v * 0.95;
    }
    shaft.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  }
  shaft.translate(x, y, z);
  parts.add(kit.sooty, shaft);

  const flue = new THREE.CircleGeometry(rt - 0.2, 32);
  flue.rotateX(-Math.PI / 2);
  flue.translate(x, y + height - 1.2, z);
  parts.add(kit.hole, flue);

  // Plinth.
  parts.add(kit.brick, box(rb * 2.5, 1.5, rb * 2.5, x, y, z));
  parts.add(kit.concrete, box(rb * 2.6, 0.18, rb * 2.6, x, y + 1.5, z));

  // Concrete ring beams at quarter heights.
  for (const t of [0.25, 0.5, 0.75]) {
    const r = radiusAt(t) + 0.05;
    const band = new THREE.CylinderGeometry(r, r + 0.01, 0.32, 48);
    band.translate(x, y + t * height, z);
    parts.add(kit.concrete, metreUV(band));
  }

  // Rungs up the side facing +z, and a lightning conductor beside them.
  for (let h = 2; h < height - 0.45; h += 1.85) {
    const radius = radiusAt(h / height);
    const hoop = new THREE.TorusGeometry(radius + 0.025, 0.045, 6, 40);
    parts.add(kit.iron, hoop.rotateX(Math.PI / 2).translate(x, y + h, z));
    for (const dx of [-0.23, 0.23]) {
      const end = Math.min(h + 1.85, height);
      parts.add(
        kit.iron,
        bar(
          new THREE.Vector3(x + dx, y + h, z + radius + 0.11),
          new THREE.Vector3(x + dx, y + end, z + radiusAt(end / height) + 0.11),
          0.032,
        ),
      );
    }
  }
  const rungs: THREE.BufferGeometry[] = [];
  for (let h = 1.9; h < height - 0.4; h += 0.34) {
    const r = radiusAt(h / height) + 0.11;
    rungs.push(box(0.44, 0.035, 0.035, x, y + h, z + r));
  }
  for (const g of rungs) parts.add(kit.iron, g);
  const rod = new THREE.CylinderGeometry(0.025, 0.025, height + 2.2, 6);
  rod.translate(0, (height + 2.2) / 2, 0);
  const lean = new THREE.Matrix4().makeShear(0, 0, 0, (rt - rb) / height, 0, 0);
  rod.applyMatrix4(lean);
  rod.translate(x + 0.5, y, z + rb + 0.06);
  parts.add(kit.iron, metreUV(rod));

  return {
    mouth: new THREE.Vector3(x, y + height + 0.5, z),
    mouthRadius: rt - 0.2,
    baseRadius: rb,
  };
}

/** An induced-draught fan at the foot of the chimney, with a brick flue running to the kiln. */
function fan(parts: Parts, kit: Kit, c: Chimney, ductToZ: number | null): THREE.Vector3 {
  const x = c.mouth.x;
  const z = c.mouth.z;
  const side = c.baseRadius * 1.25 + 1.4;
  parts.add(kit.steel, box(2.3, 2.1, 2.1, x + side, 0, z));
  const scroll = new THREE.CylinderGeometry(1.05, 1.05, 0.8, 28);
  scroll.rotateZ(Math.PI / 2);
  scroll.translate(x + side + 1.55, 1.3, z);
  parts.add(kit.steel, metreUV(scroll));
  const motor = new THREE.CylinderGeometry(0.38, 0.38, 0.9, 16);
  motor.rotateZ(Math.PI / 2);
  motor.translate(x + side + 2.4, 1.3, z);
  parts.add(kit.iron, metreUV(motor));
  parts.add(kit.steel, box(side - c.baseRadius, 0.9, 0.9, x + (side + c.baseRadius) / 2, 0.6, z));
  if (ductToZ === null) return new THREE.Vector3(x + side + 1, 2.6, z);
  // Brick flue from the kiln wall to the chimney, along the ground.
  const length = Math.abs(ductToZ - z) - c.baseRadius;
  const mid = (ductToZ + z + Math.sign(ductToZ - z) * c.baseRadius) / 2;
  parts.add(kit.brick, box(1.7, 1.3, length, x, 0, mid));
  parts.add(kit.concrete, box(1.9, 0.12, length, x, 1.3, mid));
  return new THREE.Vector3(x + side + 1, 2.6, z);
}

/** The open kilns: an oval trench round a central island, or a rectangular one. */
function openKiln(kit: Kit, layout: KilnLayout, seed: number, light: boolean): KilnModel {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const parts = new Parts();
  const r = rng(seed);
  const L = layout.length.metres;
  const W = layout.width.metres;
  const oval = layout.plan === "oval";
  const trench = oval ? 6 : 10;
  const corner = oval ? W / 2 : 2.5;
  const top = 2.85;
  const outer: Track = { a: L / 2, b: W / 2, r: corner };
  const inner: Track = { a: L / 2 - trench, b: W / 2 - trench, r: Math.max(corner - trench, 0.4) };
  const islandTop = top + 0.35;

  const ring = ringSolid(outer, inner, top);
  geometries.push(ring);
  group.add(solid(new THREE.Mesh(ring, [kit.ash, kit.brick])));
  const island = ringSolid(inner, null, islandTop);
  geometries.push(island);
  group.add(solid(new THREE.Mesh(island, [oval ? kit.earth : kit.ash, kit.brick])));
  const slope = bank(outer, top * 0.26, 3.5, seed);
  geometries.push(slope);
  group.add(solid(new THREE.Mesh(slope, kit.earth), false));

  // Stoking holes in rows across the trench, about a metre apart (drawn).
  const centre: Track = {
    a: L / 2 - trench / 2,
    b: W / 2 - trench / 2,
    r: Math.max(corner - trench / 2, 0.3),
  };
  // Raised coping, battered buttresses and recessed loading wickets follow the
  // same curved perimeter as the trench, including the round ends of the FCK.
  const perimeter = trackLength(outer);
  const course = Math.ceil(perimeter / 0.65);
  for (let k = 0; k < course; k++) {
    const p = trackPoint(outer, ((k + 0.5) * perimeter) / course);
    const angle = Math.atan2(p.nx, p.nz);
    const cap = box(
      perimeter / course - 0.009,
      between(r, 0.14, 0.18),
      0.4,
      p.x - 0.12 * p.nx,
      top - 0.03,
      p.z - 0.12 * p.nz,
      angle,
    );
    parts.add(kit.brickTinted, tint(cap, new THREE.Color().setScalar(between(r, 0.6, 1.25))));
  }
  const bays = Math.floor(perimeter / 5.8);
  for (let k = 0; k < bays; k++) {
    const p = trackPoint(outer, ((k + 0.5) * perimeter) / bays);
    const turn = Math.atan2(p.nx, p.nz);
    const local = (g: THREE.BufferGeometry) => g.rotateY(turn).translate(p.x, 0, p.z);
    const closed = k % 4 !== 1;
    parts.add(kit.hole, local(box(1.15, 1.42, 0.07, 0, 0.65, 0.04)));
    if (closed)
      parts.add(
        kit.brickTinted,
        tint(local(box(1.04, 1.32, 0.08, 0, 0.65, 0.05)), new THREE.Color(0.53, 0.44, 0.35)),
      );
    for (const dx of [-0.73, 0.73]) {
      parts.add(kit.brick, local(box(0.34, 1.6, 0.41, dx, 0.5, 0.15)));
      parts.add(kit.brick, local(box(0.47, 0.63, 0.68, dx, 0.5, 0.2)));
    }
    const arch = new THREE.RingGeometry(0.56, 0.91, 18, 1, 0, Math.PI).scale(1, 0.7, 1);
    parts.add(kit.brick, local(metreUV(arch.translate(0, 2.07, 0.36))));
    const recess = new THREE.CircleGeometry(0.57, 18, 0, Math.PI).scale(1, 0.7, 1);
    parts.add(kit.hole, local(recess.translate(0, 2.06, 0.08)));
    parts.add(kit.iron, local(box(1.9, 0.08, 0.45, 0, 2.04, 0.16)));
    parts.add(kit.brick, local(box(1.82, 0.19, 0.5, 0, 2.64, 0.16)));
  }
  const pitch = 1.1;
  const across = Math.floor((trench - 1.2) / 0.95) + 1;
  const rows = Math.floor(trackLength(centre) / pitch);
  // Zones along the front run, from its left end: bricks being unloaded, the fire, bricks being
  // set. Their places are drawn; in a working kiln the fire moves round a few metres a day.
  const unload: [number, number] = [4, 11];
  const fire: [number, number] = [13, 20];
  const load: [number, number] = [22, 29];
  const inside = (d: number, z: [number, number]): boolean => d >= z[0] && d <= z[1];
  const lids: THREE.Matrix4[] = [];
  const open: THREE.Vector3[] = [];
  const m = new THREE.Matrix4();
  for (let i = 0; i < rows; i += 1) {
    const d = i * pitch + pitch / 2;
    if (inside(d, unload) || inside(d, load)) continue;
    const p = trackPoint(centre, d);
    for (let k = 0; k < across; k += 1) {
      const off = (k - (across - 1) / 2) * 0.95;
      const x = p.x + p.nx * off;
      const z = p.z + p.nz * off;
      if (inside(d, fire) && (k + i) % 2 === 0) {
        open.push(new THREE.Vector3(x, top, z));
      } else {
        lids.push(m.clone().makeTranslation(x, top + 0.025, z));
      }
    }
  }
  const lid = new THREE.CylinderGeometry(0.13, 0.14, 0.05, 12);
  geometries.push(lid);
  const lidMesh = new THREE.InstancedMesh(lid, kit.iron, lids.length + open.length);
  lids.forEach((l, i) => {
    lidMesh.setMatrixAt(i, l);
  });
  // Lifted lids lie tilted beside their holes.
  open.forEach((o, i) => {
    const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0.5, between(r, 0, 6), 0.2));
    m.compose(new THREE.Vector3(o.x + 0.32, top + 0.06, o.z + 0.1), q, new THREE.Vector3(1, 1, 1));
    lidMesh.setMatrixAt(lids.length + i, m);
  });
  lidMesh.castShadow = !light;
  lidMesh.receiveShadow = true;
  group.add(lidMesh);
  for (const vent of open) {
    const rim = new THREE.TorusGeometry(0.205, 0.063, 7, 16);
    parts.add(kit.iron, rim.rotateX(Math.PI / 2).translate(vent.x, top + 0.05, vent.z));
    const scorch = new THREE.RingGeometry(0.21, between(r, 0.29, 0.4), 11);
    parts.add(
      kit.coal,
      metreUV(scorch.rotateX(-Math.PI / 2).translate(vent.x, top + 0.011, vent.z)),
    );
  }
  const glowDisk = new THREE.CircleGeometry(0.165, 14);
  glowDisk.rotateX(-Math.PI / 2);
  geometries.push(glowDisk);
  const glowMesh = new THREE.InstancedMesh(glowDisk, kit.glow, open.length);
  open.forEach((o, i) => {
    glowMesh.setMatrixAt(i, m.makeTranslation(o.x, top + 0.006, o.z));
  });
  group.add(glowMesh);

  // The open runs on the front straight: fired bricks bared for unloading, green bricks being set
  // above the ash, both with ash heaped along their edges.
  const runStart = -(centre.a - centre.r);
  const zIn = W / 2 - trench + 0.35;
  const zOut = W / 2 - 0.35;
  const depth = zOut - zIn;
  const zMid = (zIn + zOut) / 2;
  const span = (z: [number, number]): [number, number] => [runStart + z[0], z[1] - z[0]];
  const [ux, ul] = span(unload);
  const bared = new THREE.PlaneGeometry(ul, depth);
  bared.rotateX(-Math.PI / 2);
  bared.translate(ux + ul / 2, top + 0.01, zMid);
  parts.add(kit.firedSetting, metreUV(bared));
  const [lx, ll] = span(load);
  parts.add(kit.hack, box(ll * 0.7, 0.55, depth, lx + ll * 0.35, top, zMid));
  parts.add(kit.greenSetting, box(ll * 0.3, 0.05, depth, lx + ll * 0.85, top, zMid));
  for (const [sx, sl] of [span(unload), span(load)]) {
    parts.add(kit.ash, box(sl + 0.8, 0.18, 0.4, sx + sl / 2, top, zIn - 0.2));
    parts.add(kit.ash, box(sl + 0.8, 0.18, 0.4, sx + sl / 2, top, zOut + 0.2));
    parts.add(kit.ash, box(0.4, 0.22, depth, sx - 0.2, top, zMid));
    parts.add(kit.ash, box(0.4, 0.22, depth, sx + sl + 0.2, top, zMid));
  }
  // Coal heaped by the stokers beside the fire.
  // Uneven packs left as the fired chamber is unloaded.
  for (let row = 0; row < Math.floor(depth / 0.72); row++) {
    const n = Math.floor(between(r, 1, 6));
    for (let i = 0; i < n; i++) {
      const g = box(
        0.96,
        between(r, 0.2, 0.95),
        0.67,
        ux + 0.55 + i * 1.03,
        top,
        zIn + 0.4 + row * 0.72,
      );
      parts.add(kit.stack, tint(g, new THREE.Color(0.85, 0.68, 0.56)));
    }
  }
  for (const sx of [ux + ul / 2, lx + ll / 2]) {
    for (let i = 0; i < 13; i++) {
      parts.add(kit.brick, box(2.05, top * (1 - i / 14), 0.32, sx, 0, W / 2 + 0.15 + 0.31 * i));
    }
  }
  const [fx, fl] = span(fire);
  for (let k = 0; k < 5; k += 1) {
    const cone = new THREE.ConeGeometry(between(r, 0.35, 0.55), between(r, 0.22, 0.36), 10);
    cone.translate(fx + (k + 0.5) * (fl / 5), top + 0.14, zOut + between(r, -0.2, 0.15));
    parts.add(kit.coal, metreUV(cone));
  }

  // Chimney: in the middle of the island for the fixed chimney kiln, beside the long back side
  // for the zig-zag (World Bank 2011, sections 3.1 and 3.2).
  // Stoking platform and loose fuel on the central spine.
  for (const dx of [-3.8, 4.6]) {
    const x = fx + fl / 2 + dx;
    parts.add(kit.brick, box(2.7, 0.45, 1.35, x, islandTop, 0));
    for (let i = 0; i < 9; i++) {
      const lump = new THREE.DodecahedronGeometry(between(r, 0.24, 0.51), 0);
      parts.add(
        kit.coal,
        metreUV(
          lump.translate(x + between(r, -1.05, 1.05), islandTop + 0.47, between(r, -0.42, 0.42)),
        ),
      );
    }
  }
  const height = layout.chimney.metres;
  let c: Chimney;
  let fanAt: THREE.Vector3 | undefined;
  let back = W / 2 + 3.4;
  if (oval) {
    c = chimney(parts, kit, height, 0, islandTop, 0);
  } else {
    const cz = -(W / 2 + 8);
    c = chimney(parts, kit, height, 0, 0, cz);
    fanAt = fan(parts, kit, c, -W / 2);
    back = -cz + c.baseRadius * 1.3 + 4;
  }
  parts.build(group, geometries);

  const vents = open.filter((_, i) => i % 2 === 0);
  return {
    group,
    layout,
    mouth: c.mouth,
    mouthRadius: c.mouthRadius,
    vents,
    anchors: {
      chimney: c.mouth.clone().add(new THREE.Vector3(0, 0.6, 0)),
      holes: new THREE.Vector3(fx + fl / 2, top + 0.4, zMid),
      ...(fanAt === undefined ? {} : { fan: fanAt }),
    },
    reach: { x: L / 2 + 3.4, front: W / 2 + 3.4, back },
    dispose() {
      lidMesh.dispose();
      glowMesh.dispose();
      for (const g of geometries) g.dispose();
    },
  };
}

/** Columns, trusses and a pitched roof of corrugated sheet over a long building. */
function shed(
  parts: Parts,
  kit: Kit,
  length: number,
  width: number,
  eave: number,
  ridge: number,
  x: number,
  z: number,
): void {
  const bays = Math.max(2, Math.round(length / 6));
  for (let i = 0; i <= bays; i += 1) {
    const px = x - length / 2 + (i * length) / bays;
    for (const side of [-1, 1]) {
      parts.add(kit.steel, box(0.28, eave, 0.28, px, 0, z + side * (width / 2)));
    }
    parts.add(kit.steel, box(0.16, 0.3, width, px, eave - 0.3, z));
    parts.add(kit.steel, box(0.12, ridge - eave, 0.12, px, eave, z));
  }
  for (let i = 0; i <= bays; i++) {
    const px = x - length / 2 + (i * length) / bays;
    for (const side of [-1, 1]) {
      parts.add(
        kit.iron,
        bar(
          new THREE.Vector3(px, eave - 0.2, z + (side * width) / 2),
          new THREE.Vector3(px, ridge - 0.21, z),
          0.13,
        ),
      );
      parts.add(
        kit.steel,
        bar(
          new THREE.Vector3(px, eave - 1.6, z + (side * width) / 2),
          new THREE.Vector3(px, eave - 0.1, z + side * (width / 2 - 1.8)),
          0.095,
        ),
      );
      parts.add(kit.brick, box(0.65, 0.77, 0.65, px, 0, z + (side * width) / 2));
    }
  }
  const overhang = 1.2;
  const half = width / 2 + overhang;
  const drop = ((ridge - eave) * half) / (width / 2);
  const slope = Math.hypot(half, drop);
  const angle = Math.atan2(drop, half);
  for (const side of [-1, 1]) {
    const roof = new THREE.PlaneGeometry(length + 2 * overhang, slope);
    roof.rotateX(-Math.PI / 2);
    roof.rotateX(side * angle);
    roof.translate(x, ridge - drop / 2, z + (side * half) / 2);
    parts.add(kit.sheet, metreUV(roof));
    parts.add(
      kit.iron,
      box(length + 2 * overhang, 0.23, 0.15, x, ridge - drop - 0.19, z + side * half),
    );
    for (let i = 0; i < 4; i++) {
      parts.add(
        kit.steel,
        box(
          length + 2 * overhang,
          0.1,
          0.1,
          x,
          ridge - (drop * i) / 4 - 0.1,
          z + (side * half * i) / 4,
        ),
      );
    }
  }
}

/**
 * The hybrid Hoffman kiln: an insulated, vaulted kiln under a roof on steel columns, with a
 * covered drying shed beside it. Sized from the Hoffman kiln in World Bank (2011), section 3.3.
 */
function hallKiln(kit: Kit, layout: KilnLayout, seed: number, light: boolean): KilnModel {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const parts = new Parts();
  const r = rng(seed);
  const L = layout.length.metres;
  const W = layout.width.metres;
  const coreL = L * 0.92;
  const coreW = W * 0.62;
  const wall = 2.8;
  parts.add(kit.brick, box(coreL, wall, coreW, 0, 0, 0));
  const vault = new THREE.CylinderGeometry(coreW / 2, coreW / 2, coreL, 32, 1, false, 0, Math.PI);
  vault.rotateZ(Math.PI / 2);
  vault.scale(1, 0.32, 1);
  vault.translate(0, wall, 0);
  parts.add(kit.brick, metreUV(vault));

  // Fuel holes along the crown of the vault.
  const lids: THREE.Vector3[] = [];
  const open: THREE.Vector3[] = [];
  for (let x = -coreL / 2 + 2; x < coreL / 2 - 2; x += 1.2) {
    for (const z of [-0.9, 0, 0.9]) {
      const y = wall + Math.sqrt(Math.max(0, (coreW / 2) ** 2 - z * z)) * 0.32;
      const v = new THREE.Vector3(x, y, z);
      if (x > -6 && x < 2 && r() < 0.5) open.push(v);
      else lids.push(v);
    }
  }
  const lid = new THREE.CylinderGeometry(0.12, 0.13, 0.05, 10);
  geometries.push(lid);
  const lidMesh = new THREE.InstancedMesh(lid, kit.iron, lids.length);
  const m = new THREE.Matrix4();
  lids.forEach((v, i) => {
    lidMesh.setMatrixAt(i, m.makeTranslation(v.x, v.y + 0.02, v.z));
  });
  lidMesh.castShadow = !light;
  group.add(lidMesh);
  const glowDisk = new THREE.CircleGeometry(0.11, 12);
  glowDisk.rotateX(-Math.PI / 2);
  geometries.push(glowDisk);
  const glowMesh = new THREE.InstancedMesh(glowDisk, kit.glow, open.length);
  open.forEach((v, i) => {
    glowMesh.setMatrixAt(i, m.makeTranslation(v.x, v.y + 0.01, v.z));
  });
  group.add(glowMesh);

  shed(parts, kit, L, W, 7.2, 9.8, 0, 0);
  // Covered drying shed with racks of green bricks.
  const dryZ = W / 2 + 13;
  const dryL = L * 0.7;
  shed(parts, kit, dryL, 9, 4.2, 5.6, 0, dryZ);
  for (let k = 0; k < 4; k += 1) {
    parts.add(kit.hack, box(dryL - 6, 1.5, 0.6, 0, 0, dryZ - 3 + k * 2));
  }

  const height = layout.chimney.metres;
  const cx = L / 2 + 6;
  const cz = -W / 2 + 1;
  const c = chimney(parts, kit, height, cx, 0, cz);
  const fanAt = fan(parts, kit, c, null);
  parts.add(kit.brick, box(cx - coreL / 2, 1.3, 1.7, (cx + coreL / 2) / 2, 0, cz));
  parts.build(group, geometries);

  return {
    group,
    layout,
    mouth: c.mouth,
    mouthRadius: c.mouthRadius,
    vents: open.filter((_, i) => i % 3 === 0),
    anchors: {
      chimney: c.mouth.clone().add(new THREE.Vector3(0, 0.6, 0)),
      roof: new THREE.Vector3(-L / 4, 10.4, 0),
      fan: fanAt,
    },
    reach: { x: L / 2 + 12, front: dryZ + 6, back: W / 2 + 6 },
    dispose() {
      lidMesh.dispose();
      glowMesh.dispose();
      for (const g of geometries) g.dispose();
    },
  };
}

/** A kiln car on rails carrying a stack of bricks. */
function car(parts: Parts, kit: Kit, x: number, fired: boolean): void {
  parts.add(kit.steel, box(3.1, 0.45, 2.1, x, 0.22, 0));
  for (const dx of [-1, 1]) {
    for (const dz of [-0.75, 0.75]) {
      const wheel = new THREE.CylinderGeometry(0.2, 0.2, 0.12, 12);
      wheel.rotateX(Math.PI / 2);
      wheel.translate(x + dx * 1.05, 0.3, dz);
      parts.add(kit.iron, metreUV(wheel));
    }
  }
  parts.add(fired ? kit.stack : kit.hack, fired ? brickStack(x) : box(2.8, 1.5, 1.9, x, 0.67, 0));
}

function brickStack(x: number): THREE.BufferGeometry {
  const g = box(2.8, 1.5, 1.9, x, 0.67, 0);
  const p = g.attributes.position;
  if (p !== undefined) {
    const colours = new Float32Array(p.count * 3).fill(1);
    colours.forEach((_, i) => {
      if (i % 3 === 1) colours[i] = 0.82;
      if (i % 3 === 2) colours[i] = 0.78;
    });
    g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  }
  return g;
}

/**
 * The tunnel kiln: a long insulated tunnel under a shed, with kiln cars on rails carrying green
 * bricks in at one end and fired bricks out at the other. Every size here is drawn.
 */
function tunnelKiln(kit: Kit, layout: KilnLayout): KilnModel {
  const group = new THREE.Group();
  const geometries: THREE.BufferGeometry[] = [];
  const parts = new Parts();
  const L = layout.length.metres;
  const W = layout.width.metres;
  parts.add(kit.brick, box(L, 3.4, 6, 0, 0, 0));
  parts.add(kit.concrete, box(L + 0.4, 0.2, 6.4, 0, 3.4, 0));
  for (const side of [-1, 1]) {
    const portal = new THREE.PlaneGeometry(2.4, 2.3);
    portal.rotateY((side * Math.PI) / 2);
    portal.translate(side * (L / 2 + 0.01), 1.15, 0);
    parts.add(kit.hole, portal);
  }
  shed(parts, kit, L, W, 6, 8.2, 0, 0);
  const reach = L / 2 + 26;
  for (const z of [-0.75, 0.75]) parts.add(kit.iron, box(reach * 2, 0.12, 0.08, 0, 0, z));
  for (let x = -reach; x <= reach; x += 0.9) {
    if (Math.abs(x) < L / 2) continue;
    parts.add(kit.concrete, box(0.22, 0.08, 2.2, x, -0.02, 0));
  }
  for (let k = 0; k < 3; k += 1) {
    car(parts, kit, -L / 2 - 3 - k * 3.6, false);
    car(parts, kit, L / 2 + 3 + k * 3.6, true);
  }
  const height = layout.chimney.metres;
  const cx = L * 0.18;
  const cz = -(W / 2 + 6);
  const c = chimney(parts, kit, height, cx, 0, cz);
  const fanAt = fan(parts, kit, c, -3);
  parts.build(group, geometries);
  return {
    group,
    layout,
    mouth: c.mouth,
    mouthRadius: c.mouthRadius,
    vents: [],
    anchors: {
      chimney: c.mouth.clone().add(new THREE.Vector3(0, 0.6, 0)),
      cars: new THREE.Vector3(L / 2 + 6, 2.8, 0),
      roof: new THREE.Vector3(-L / 4, 8.8, 0),
      fan: fanAt,
    },
    reach: { x: reach + 2, front: W / 2 + 2, back: -cz + c.baseRadius * 1.3 + 4 },
    dispose() {
      for (const g of geometries) g.dispose();
    },
  };
}

export function buildKiln(kit: Kit, kiln: Kiln, light: boolean): KilnModel {
  const layout = LAYOUT[kiln];
  const seed = kiln.length * 97 + 11;
  switch (layout.plan) {
    case "oval":
    case "rectangle":
      return openKiln(kit, layout, seed, light);
    case "hall":
      return hallKiln(kit, layout, seed, light);
    case "tunnel":
      return tunnelKiln(kit, layout);
  }
}
