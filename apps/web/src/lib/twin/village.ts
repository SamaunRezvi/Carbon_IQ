import * as THREE from "three";
import { between, rng } from "./random";
import { shadeFoliage } from "./coverage";

/**
 * Homesteads where the site map shows villages and homestead groves: a few houses round a
 * courtyard on a raised earth plinth, as rural houses in coastal Bangladesh stand above flood
 * level, with coconut palms beside them. Walls of corrugated iron or woven bamboo, roofs of
 * corrugated iron or thatch. The map gives where villages are; every house and palm is drawn.
 */

interface Disposable {
  dispose(): void;
}

export interface VillageOptions {
  readonly seed: number;
  /** Plot radius; nothing is built close to the plot. */
  readonly keepClear: number;
  readonly reach: number;
  readonly light: boolean;
  readonly groundAt: (x: number, z: number) => number;
  /** WorldCover class under a point. */
  readonly cover: (x: number, z: number) => number;
  /** Map classes for villages and for homestead groves. */
  readonly built: number;
  readonly grove: number;
  readonly water: number;
  /** Distance past which groves are drawn as canopy, so houses there would sit under it. */
  readonly canopyFrom: number;
  /** Draw the houses; without them only the palms of the homesteads stand. */
  readonly homes?: boolean;
  readonly onCompile?: (shader: THREE.WebGLProgramParametersWithUniforms) => void;
}

export interface Village {
  readonly group: THREE.Group;
  readonly disposables: Disposable[];
  readonly houses: number;
  /** Whether a tree could stand at a point without growing through a house or a palm. */
  readonly clear: (x: number, z: number) => boolean;
}

function canvas(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  return [c, ctx];
}

function finish(c: HTMLCanvasElement, colour: boolean): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 4;
  return t;
}

/** Corrugated sheet: ridges across u, with streaks and rust spots; tinted per house. */
export function corrugated(seed: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  for (let x = 0; x < size; x += 1) {
    const ridge = 0.5 + 0.5 * Math.sin((x / size) * Math.PI * 2 * 24);
    const v = Math.round(150 + ridge * 90);
    ctx.fillStyle = `rgb(${String(v)},${String(v)},${String(v)})`;
    ctx.fillRect(x, 0, 1, size);
  }
  // Rain streaks and rust running down from the nail lines.
  for (let i = 0; i < 70; i += 1) {
    const x = between(r, 0, size);
    const len = between(r, 20, 160);
    const g = ctx.createLinearGradient(0, 0, 0, len);
    g.addColorStop(0, "rgba(110, 62, 30, 0.55)");
    g.addColorStop(1, "rgba(110, 62, 30, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(x, between(r, 0, size - 20), between(r, 2, 6), len);
  }
  for (let i = 0; i < 40; i += 1) {
    ctx.fillStyle = `rgba(${String(Math.round(between(r, 90, 130)))}, 55, 25, ${String(between(r, 0.15, 0.4))})`;
    ctx.beginPath();
    ctx.arc(between(r, 0, size), between(r, 0, size), between(r, 4, 18), 0, Math.PI * 2);
    ctx.fill();
  }
  return finish(c, true);
}

/** Woven bamboo matting (bera): a diagonal twill of pale strips. */
function bamboo(seed: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  const cell = 16;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      const over = (x / cell + y / cell) % 4 < 2;
      const v = Math.round(between(r, 175, 215) * (over ? 1 : 0.82));
      ctx.fillStyle = `rgb(${String(v)},${String(Math.round(v * 0.86))},${String(Math.round(v * 0.62))})`;
      if (over) ctx.fillRect(x, y + 1, cell, cell - 2);
      else ctx.fillRect(x + 1, y, cell - 2, cell);
    }
  }
  return finish(c, true);
}

/** Thatch of rice straw: dense streaks running down the slope. */
export function thatch(seed: number): THREE.CanvasTexture {
  const size = 256;
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  ctx.fillStyle = "rgb(150, 120, 74)";
  ctx.fillRect(0, 0, size, size);
  for (let i = 0; i < 2200; i += 1) {
    const v = Math.round(between(r, 90, 200));
    ctx.strokeStyle = `rgba(${String(v)},${String(Math.round(v * 0.8))},${String(Math.round(v * 0.5))},0.6)`;
    ctx.lineWidth = between(r, 0.6, 1.6);
    const x = between(r, 0, size);
    const y = between(r, 0, size);
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + between(r, -3, 3), y + between(r, 12, 40));
    ctx.stroke();
  }
  return finish(c, true);
}

/** One coconut frond: a midrib with drooping leaflets on both sides, on a clear card. */
export function frond(seed: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  const r = rng(seed);
  ctx.lineCap = "round";
  for (let i = 0; i < 46; i += 1) {
    const t = i / 46;
    const x = 20 + t * (w - 40);
    const len = h * 0.46 * Math.sin(Math.PI * (0.15 + t * 0.85)) + 6;
    for (const side of [-1, 1]) {
      const v = Math.round(between(r, 70, 120));
      ctx.strokeStyle = `rgb(${String(Math.round(v * 0.75))},${String(v + 30)},${String(Math.round(v * 0.45))})`;
      ctx.lineWidth = between(r, 3, 5);
      ctx.beginPath();
      ctx.moveTo(x, h / 2);
      ctx.quadraticCurveTo(
        x + len * 0.5,
        h / 2 + side * len * 0.6,
        x + len * 0.9,
        h / 2 + side * len,
      );
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgb(150, 140, 80)";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(10, h / 2);
  ctx.lineTo(w - 10, h / 2);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A gable roof of unit size: eaves at y 0 on z = +-0.5, ridge at y 1 along x. */
function gable(): THREE.BufferGeometry {
  const p = [
    // Front slope.
    [-0.5, 0, 0.5],
    [0.5, 0, 0.5],
    [0.5, 1, 0],
    [-0.5, 0, 0.5],
    [0.5, 1, 0],
    [-0.5, 1, 0],
    // Back slope.
    [0.5, 0, -0.5],
    [-0.5, 0, -0.5],
    [-0.5, 1, 0],
    [0.5, 0, -0.5],
    [-0.5, 1, 0],
    [0.5, 1, 0],
    // Gable ends.
    [0.5, 0, 0.5],
    [0.5, 0, -0.5],
    [0.5, 1, 0],
    [-0.5, 0, -0.5],
    [-0.5, 0, 0.5],
    [-0.5, 1, 0],
  ];
  const uv = [
    [0, 0],
    [2, 0],
    [2, 1],
    [0, 0],
    [2, 1],
    [0, 1],
    [0, 0],
    [2, 0],
    [2, 1],
    [0, 0],
    [2, 1],
    [0, 1],
    [0, 0],
    [1, 0],
    [0.5, 0.6],
    [0, 0],
    [1, 0],
    [0.5, 0.6],
  ];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(p.flat(), 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv.flat(), 2));
  g.computeVertexNormals();
  return g;
}

/** A frond card from its base along +x, arched so the tip droops below the base. */
export function frondGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 0.28, 8, 1);
  g.translate(0.5, 0, 0);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  if (p !== undefined) {
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      p.setY(i, Math.sin(x * 1.6) * 0.28 - x * x * 0.55);
    }
  }
  g.computeVertexNormals();
  return g;
}

interface Spot {
  readonly x: number;
  readonly z: number;
}

/** Builds the homesteads around the plot. */
export function buildVillage(o: VillageOptions): Village {
  const r = rng(o.seed);
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const allowed = (x: number, z: number): boolean => {
    const d = Math.hypot(x, z);
    if (d < o.keepClear || d > o.reach) return false;
    const c = o.cover(x, z);
    if (c === o.built) return true;
    // Groves further out are drawn as canopy; a house there would sit under it.
    return c === o.grove && d < o.canopyFrom;
  };

  // Homestead centres: dense in villages, sparse in the groves round the fields.
  const centres: Spot[] = [];
  const tries = o.light ? 2500 : 6000;
  for (let i = 0; i < tries && centres.length < (o.light ? 50 : 120); i += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = Math.sqrt(between(r, o.keepClear ** 2, o.reach ** 2));
    const x = Math.cos(a) * d;
    const z = Math.sin(a) * d;
    if (!allowed(x, z)) continue;
    if (o.cover(x, z) !== o.built && r() > 0.35) continue;
    if (centres.some((c) => Math.hypot(c.x - x, c.z - z) < 26)) continue;
    centres.push({ x, z });
  }

  interface House {
    readonly at: THREE.Vector3;
    readonly turn: number;
    readonly w: number;
    readonly d: number;
    readonly wall: number;
    readonly rise: number;
    readonly bamboo: boolean;
    readonly straw: boolean;
  }
  const houses: House[] = [];
  const palms: Spot[] = [];
  for (const c of centres) {
    const n = Math.floor(between(r, 2, 5));
    const facing = between(r, 0, Math.PI * 2);
    for (let k = 0; k < n; k += 1) {
      // Houses stand round the courtyard, their long sides facing it.
      const a = facing + (k / n) * Math.PI * 2 + between(r, -0.2, 0.2);
      const dist = between(r, 6, 8.5);
      const x = c.x + Math.cos(a) * dist;
      const z = c.z + Math.sin(a) * dist;
      if (o.homes === false || !allowed(x, z)) continue;
      const y = o.groundAt(x, z);
      if (y < 0.3) continue;
      houses.push({
        at: new THREE.Vector3(x, y, z),
        // Local +z, the door side, points back to the courtyard.
        turn: Math.atan2(-Math.cos(a), -Math.sin(a)),
        w: between(r, 5.5, 8.5),
        d: between(r, 3.6, 4.8),
        wall: between(r, 2.1, 2.6),
        rise: between(r, 0.9, 1.4),
        bamboo: r() < 0.3,
        straw: r() < 0.15,
      });
    }
    const p = Math.floor(between(r, 2, 6));
    for (let k = 0; k < p; k += 1) {
      const a = between(r, 0, Math.PI * 2);
      const dist = between(r, 11, 17);
      const x = c.x + Math.cos(a) * dist;
      const z = c.z + Math.sin(a) * dist;
      if (o.groundAt(x, z) > 0.3 && Math.hypot(x, z) > o.keepClear) palms.push({ x, z });
    }
  }

  const unitBox = new THREE.BoxGeometry(1, 1, 1);
  unitBox.translate(0, 0.5, 0);
  const roofGeometry = gable();
  disposables.push(unitBox, roofGeometry);
  const material = (
    map: THREE.Texture | null,
    colour: string,
    roughness: number,
    metalness = 0,
    repeat = 1,
  ): THREE.MeshStandardMaterial => {
    if (map !== null) map.repeat.set(repeat, repeat);
    const m = new THREE.MeshStandardMaterial({ map, color: colour, roughness, metalness });
    if (o.onCompile !== undefined) m.onBeforeCompile = o.onCompile;
    disposables.push(m);
    if (map !== null) disposables.push(map);
    return m;
  };
  const tin = material(corrugated(o.seed + 1), "#ffffff", 0.55, 0.35);
  const roofTin = material(corrugated(o.seed + 2), "#ffffff", 0.5, 0.4);
  const weave = material(bamboo(o.seed + 3), "#ffffff", 0.9);
  const straw = material(thatch(o.seed + 4), "#ffffff", 1);
  const earth = material(null, "#8a7356", 1);
  const dark = material(null, "#2a221a", 0.9);

  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const tint = new THREE.Color();
  const instanced = (
    geometry: THREE.BufferGeometry,
    mat: THREE.Material,
    items: readonly { matrix: THREE.Matrix4; colour?: THREE.Color }[],
  ): void => {
    if (items.length === 0) return;
    const mesh = new THREE.InstancedMesh(geometry, mat, items.length);
    items.forEach((it, i) => {
      mesh.setMatrixAt(i, it.matrix);
      if (it.colour !== undefined) mesh.setColorAt(i, it.colour);
    });
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(mesh);
  };
  const plinths: { matrix: THREE.Matrix4 }[] = [];
  const tinWalls: { matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
  const bambooWalls: { matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
  const tinRoofs: { matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
  const strawRoofs: { matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
  const openings: { matrix: THREE.Matrix4 }[] = [];
  // Weathered grey, new silver, rusted brown, and the painted green and blue of many houses.
  const WALLS = ["#9aa0a2", "#c4c8c8", "#8a6a4e", "#5f8a6a", "#5a7a9a", "#a3a7a8"] as const;
  const ROOFS = ["#8f9598", "#b9bdbd", "#7d5a40", "#6b5040", "#a0a4a4"] as const;
  for (const h of houses) {
    q.setFromAxisAngle(up, h.turn);
    const plinth = 0.55;
    const base = h.at.clone().setY(h.at.y - 0.25);
    plinths.push({
      matrix: new THREE.Matrix4().compose(
        base,
        q,
        new THREE.Vector3(h.w + 1.6, plinth + 0.25, h.d + 1.6),
      ),
    });
    const floor = h.at.y + plinth;
    const wallAt = new THREE.Vector3(h.at.x, floor, h.at.z);
    const wallScale = new THREE.Vector3(h.w, h.wall, h.d);
    const pick = <T>(list: readonly T[]): T => list[Math.floor(r() * list.length)] as T;
    if (h.bamboo) {
      tint.setRGB(between(r, 0.85, 1), between(r, 0.85, 1), between(r, 0.8, 0.95));
      bambooWalls.push({
        matrix: new THREE.Matrix4().compose(wallAt, q, wallScale),
        colour: tint.clone(),
      });
    } else {
      tinWalls.push({
        matrix: new THREE.Matrix4().compose(wallAt, q, wallScale),
        colour: new THREE.Color(pick(WALLS)),
      });
    }
    const roofAt = new THREE.Vector3(h.at.x, floor + h.wall, h.at.z);
    const roofScale = new THREE.Vector3(h.w + 0.9, h.rise, h.d + 1.2);
    if (h.straw) {
      strawRoofs.push({
        matrix: new THREE.Matrix4().compose(roofAt, q, roofScale.setY(h.rise * 1.4)),
        colour: tint.setRGB(between(r, 0.8, 1), between(r, 0.8, 1), between(r, 0.75, 0.95)).clone(),
      });
    } else {
      tinRoofs.push({
        matrix: new THREE.Matrix4().compose(roofAt, q, roofScale),
        colour: new THREE.Color(pick(ROOFS)),
      });
    }
    // A door and a shuttered window on the side that faces the courtyard.
    const face = new THREE.Vector3(0, 0, h.d / 2 + 0.02).applyQuaternion(q);
    const along = new THREE.Vector3(1, 0, 0).applyQuaternion(q);
    const door = wallAt
      .clone()
      .add(face)
      .addScaledVector(along, -h.w * 0.15);
    openings.push({
      matrix: new THREE.Matrix4().compose(door, q, new THREE.Vector3(0.9, 1.9, 0.05)),
    });
    const shutter = wallAt
      .clone()
      .add(face)
      .addScaledVector(along, h.w * 0.25);
    shutter.y += 0.9;
    openings.push({
      matrix: new THREE.Matrix4().compose(shutter, q, new THREE.Vector3(0.8, 0.7, 0.05)),
    });
  }
  instanced(unitBox, earth, plinths);
  instanced(unitBox, tin, tinWalls);
  instanced(unitBox, weave, bambooWalls);
  instanced(roofGeometry, roofTin, tinRoofs);
  instanced(roofGeometry, straw, strawRoofs);
  instanced(unitBox, dark, openings);

  // Coconut palms: a slim, leaning trunk and a crown of arched fronds.
  if (palms.length > 0) {
    const trunkGeometry = new THREE.CylinderGeometry(0.13, 0.2, 1, 7, 1, true);
    trunkGeometry.translate(0, 0.5, 0);
    const trunkMaterial = material(null, "#7d7262", 1);
    const frondTex = frond(o.seed + 5);
    const frondMaterial = new THREE.MeshStandardMaterial({
      map: frondTex,
      alphaTest: 0.4,
      side: THREE.DoubleSide,
      roughness: 0.7,
      color: "#d8e0c0",
    });
    const frondCompile = o.onCompile;
    frondMaterial.onBeforeCompile = (shader) => {
      shadeFoliage(shader);
      frondCompile?.(shader);
    };
    const fg = frondGeometry();
    disposables.push(trunkGeometry, frondTex, frondMaterial, fg);
    const trunks: { matrix: THREE.Matrix4 }[] = [];
    const fronds: { matrix: THREE.Matrix4; colour: THREE.Color }[] = [];
    const per = 14;
    for (const p of palms) {
      const height = between(r, 8, 15);
      const y = o.groundAt(p.x, p.z);
      const leanDir = between(r, 0, Math.PI * 2);
      const lean = between(r, 0.02, 0.14);
      const tilt = new THREE.Quaternion().setFromAxisAngle(
        new THREE.Vector3(Math.cos(leanDir), 0, Math.sin(leanDir)),
        lean,
      );
      trunks.push({
        matrix: new THREE.Matrix4().compose(
          new THREE.Vector3(p.x, y - 0.2, p.z),
          tilt,
          new THREE.Vector3(1, height, 1),
        ),
      });
      const top = new THREE.Vector3(0, height - 0.2, 0).applyQuaternion(tilt);
      top.x += p.x;
      top.y += y;
      top.z += p.z;
      const length = between(r, 3.6, 4.8);
      for (let k = 0; k < per; k += 1) {
        const yaw = (k / per) * Math.PI * 2 + between(r, -0.2, 0.2);
        // Young fronds rise, old ones hang.
        const pitch = between(r, -0.55, 0.6);
        const fq = new THREE.Quaternion()
          .setFromAxisAngle(up, yaw)
          .multiply(new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), pitch));
        const shade = between(r, 0.75, 1.05);
        fronds.push({
          matrix: new THREE.Matrix4().compose(
            top,
            fq,
            new THREE.Vector3(length, length, length * between(r, 0.9, 1.2)),
          ),
          colour: new THREE.Color(shade, shade, shade * 0.95),
        });
      }
    }
    instanced(trunkGeometry, trunkMaterial, trunks);
    instanced(fg, frondMaterial, fronds);
  }
  // Footprints by 20 m cell, so the check stays quick with hundreds of houses.
  const footprints = new Map<string, { x: number; z: number; r: number }[]>();
  const keyOf = (x: number, z: number): string =>
    `${String(Math.floor(x / 20))},${String(Math.floor(z / 20))}`;
  const mark = (x: number, z: number, radius: number): void => {
    const k = keyOf(x, z);
    footprints.set(k, [...(footprints.get(k) ?? []), { x, z, r: radius }]);
  };
  for (const h of houses) mark(h.at.x, h.at.z, Math.hypot(h.w, h.d) / 2 + 2.5);
  for (const p of palms) mark(p.x, p.z, 2.5);
  for (const c of centres) mark(c.x, c.z, 4.5);
  const clear = (x: number, z: number): boolean => {
    const cx = Math.floor(x / 20);
    const cz = Math.floor(z / 20);
    for (let i = -1; i <= 1; i += 1) {
      for (let j = -1; j <= 1; j += 1) {
        for (const f of footprints.get(`${String(cx + i)},${String(cz + j)}`) ?? []) {
          if (Math.hypot(f.x - x, f.z - z) < f.r) return false;
        }
      }
    }
    return true;
  };
  return { group, disposables, houses: houses.length, clear };
}
