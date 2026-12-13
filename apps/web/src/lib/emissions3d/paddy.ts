import * as THREE from "three";
import {
  GWP,
  RICE_BASELINE,
  type Amendment,
  type WaterRegime,
} from "@carbon-iq/simulator/emissions";
import { between, rng } from "../twin/random";
import { waterNormals } from "../twin/textures";
import { thatch } from "../twin/village";
import { MUD_TILE, type PaddyAssets } from "./assets";
import { createKit } from "./kit";
import {
  addCover,
  addSway,
  canopyTexture,
  headGeometry,
  hillGeometry,
  HILL_STEP,
  ringTexture,
  stemTexture,
} from "./rice";
import {
  canopyCover,
  fieldSide,
  headsShown,
  leafColour,
  methaneRatio,
  plantHeight,
  waterAt,
  type Ground,
} from "./season";
import { box, merge, metreUV, mound, solid, tint } from "./shapes";
import { createStage, type OnScreen as Placed } from "./stage";
import { buildCountry } from "./country";

/**
 * The rice field in 3D: one field of the entered area among neighbouring fields, on the chosen
 * day of the season. Water follows the regime's published definition; depths, dates, plant growth
 * and the neighbours are drawn. Bubbles breaking the water stand for methane and follow the
 * simulated emission per hectare and day; they are a picture, not a measurement.
 */

export type PaddyLabel = "field" | "water" | "bubbles" | "pump" | "tube" | "heap";
export type PaddyOnScreen = Placed<PaddyLabel>;

export interface PaddyState {
  readonly hectares: number;
  readonly days: number;
  readonly water: WaterRegime;
  readonly amendment: Amendment | "none";
  readonly amendmentTonnes: number;
  /** The paddy's simulated emission, t CO2e a year, at the published values. */
  readonly tonnes: number;
  /** Day of the season shown, from 0 (planting) to days (harvest). */
  readonly day: number;
}

export interface PaddyViewOptions {
  readonly assets: PaddyAssets;
  readonly light: boolean;
  readonly reducedMotion: boolean;
  readonly onFrame: (labels: readonly PaddyOnScreen[]) => void;
}

export interface PaddyView {
  show(state: PaddyState): void;
  frame(): void;
  dispose(): void;
}

interface Plot {
  readonly x0: number;
  readonly z0: number;
  readonly x1: number;
  readonly z1: number;
  /** Season reached, 0 to 1; null for a fallow plot. */
  readonly season: number | null;
}

const BUND = { width: 0.55, height: 0.28 } as const;

/** A flat rectangle at a height, facing up, with texture in metres. */
function flat(x0: number, z0: number, x1: number, z1: number, y: number): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0);
  g.rotateX(-Math.PI / 2);
  g.translate((x0 + x1) / 2, y, (z0 + z1) / 2);
  return metreUV(g);
}

/** Canopy rectangle carrying its colour and cover in vertex attributes. */
function canopyPiece(
  x0: number,
  z0: number,
  x1: number,
  z1: number,
  y: number,
  colour: THREE.Color,
  cover: number,
): THREE.BufferGeometry {
  const g = tint(flat(x0, z0, x1, z1, y), colour);
  const n = g.attributes.position?.count ?? 0;
  g.setAttribute("cover", new THREE.Float32BufferAttribute(new Array<number>(n).fill(cover), 1));
  return g;
}

/** The crop's edge along one side of a plot, from the water or soil to the canopy. */
function skirt(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  bottom: number,
  top: number,
  colour: THREE.Color,
): THREE.BufferGeometry {
  const length = Math.hypot(bx - ax, bz - az);
  const g = new THREE.PlaneGeometry(length, top - bottom);
  // Texture: one tile per 2.5 m along, the full height up.
  const uv = g.attributes.uv;
  if (uv !== undefined) {
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, uv.getX(i) * (length / 2.5));
  }
  g.translate(0, (top + bottom) / 2, 0);
  g.rotateY(-Math.atan2(bz - az, bx - ax));
  g.translate((ax + bx) / 2, 0, (az + bz) / 2);
  return tint(g, colour);
}

const colourOf = (season: number): THREE.Color => {
  const [r, g, b] = leafColour(season);
  return new THREE.Color(r, g, b);
};

export function createPaddyView(host: HTMLElement, options: PaddyViewOptions): PaddyView {
  const { assets, light } = options;
  const stage = createStage(host, {
    sky: assets.sky,
    light,
    reducedMotion: options.reducedMotion,
    label: "Drawn 3D view of a rice field; drag to turn it",
    shadowReach: 70,
    minDistance: 3,
    maxDistance: 420,
  });
  const { scene, controls } = stage;
  const kit = createKit(assets, stage.sharp);
  const world = buildCountry({
    earth: kit.earth,
    leaves: assets.leaves,
    bark: assets.bark,
    light,
    keepClear: 260,
  });
  scene.add(world.group);

  const textures: THREE.Texture[] = [];
  const materials: THREE.Material[] = [];
  const keep = <T extends THREE.Texture>(t: T, tile?: number): T => {
    const c = (tile === undefined ? t : t.clone());
    if (tile !== undefined) {
      c.wrapS = THREE.RepeatWrapping;
      c.wrapT = THREE.RepeatWrapping;
      c.repeat.set(1 / tile, 1 / tile);
      c.needsUpdate = true;
    }
    c.anisotropy = stage.sharp;
    textures.push(c);
    return c;
  };
  const made = <T extends THREE.Material>(m: T): T => {
    materials.push(m);
    return m;
  };

  const time = { value: 0 };
  const mud = made(
    new THREE.MeshStandardMaterial({
      map: keep(assets.mud.map, MUD_TILE),
      normalMap: keep(assets.mud.normal, MUD_TILE),
      roughnessMap: keep(assets.mud.rough, MUD_TILE),
      color: new THREE.Color(0.62, 0.58, 0.52),
      // Plot floors lie on the countryside's own ground; the offset keeps them on top far off.
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    }),
  );
  const cracked = made(
    new THREE.MeshStandardMaterial({
      map: keep(assets.cracked.map, MUD_TILE * 1.6),
      normalMap: keep(assets.cracked.normal, MUD_TILE * 1.6),
      roughness: 0.95,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -4,
    }),
  );
  const hutWall = kit.sheet.clone();
  hutWall.color = new THREE.Color(0.7, 0.72, 0.72);
  made(hutWall);
  const bundEarth = kit.earth.clone();
  bundEarth.color = new THREE.Color(0.95, 1.05, 0.78);
  made(bundEarth);
  const ripples = keep(waterNormals(), 6);
  // Shallow, silty water: mostly sky reflected at a low angle, the mud showing through close up.
  const water = made(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.2, 0.22, 0.16),
      roughness: 0.04,
      metalness: 0,
      normalMap: ripples,
      normalScale: new THREE.Vector2(0.12, 0.12),
      transparent: true,
      opacity: 0.74,
      envMapIntensity: 1.1,
    }),
  );
  const leaf = made(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.62,
    }),
  );
  addSway(leaf, time);
  const head = made(new THREE.MeshStandardMaterial({ side: THREE.DoubleSide, roughness: 0.7 }));
  addSway(head, time);
  const canopy = made(
    new THREE.MeshStandardMaterial({
      map: keep(canopyTexture(31)),
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.7,
      alphaTest: 0.01,
      // The strokes are dark at their roots; lifted so far plots match the near hills.
      color: new THREE.Color(1.55, 1.55, 1.45),
    }),
  );
  addCover(canopy);
  const stems = made(
    new THREE.MeshStandardMaterial({
      map: keep(stemTexture(37)),
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.75,
      alphaTest: 0.45,
    }),
  );
  const straw = made(
    new THREE.MeshStandardMaterial({
      map: keep(thatch(43), 1.2),
      color: new THREE.Color(1.05, 0.95, 0.7),
      roughness: 1,
    }),
  );
  const greenStraw = straw.clone();
  greenStraw.color = new THREE.Color(0.45, 0.62, 0.3);
  made(greenStraw);
  const dung = kit.earth.clone();
  dung.color = new THREE.Color(0.32, 0.25, 0.19);
  made(dung);
  const pvc = made(new THREE.MeshStandardMaterial({ color: "#d9dcd6", roughness: 0.45 }));
  const ringMap = keep(ringTexture());
  const ring = made(
    new THREE.MeshBasicMaterial({
      map: ringMap,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }),
  );

  // Fixed pieces: rice hill and head shapes, and the ring card.
  const hillShape = hillGeometry(3, light ? 8 : 11);
  const headShape = headGeometry(5);
  const ringShape = new THREE.PlaneGeometry(1, 1);
  ringShape.rotateX(-Math.PI / 2);
  const patchSize = light ? 20 : 30;
  const maxHills =
    Math.ceil(patchSize / HILL_STEP.along + 1) * Math.ceil(patchSize / HILL_STEP.across + 1);
  const hills = new THREE.InstancedMesh(hillShape, leaf, maxHills);
  hills.receiveShadow = true;
  hills.castShadow = false;
  hills.frustumCulled = false;
  const heads = new THREE.InstancedMesh(headShape, head, maxHills);
  heads.frustumCulled = false;
  scene.add(hills, heads);
  const maxRings = light ? 120 : 260;
  const rings = new THREE.InstancedMesh(ringShape, ring, maxRings);
  rings.frustumCulled = false;
  rings.count = 0;
  rings.renderOrder = 3;
  rings.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  scene.add(rings);

  let state: PaddyState | null = null;
  let side = 100;
  let fieldWater = waterAt("continuous", 0);
  let height = 1;
  let ratio = 0;
  let built: THREE.Group | null = null;
  const builtGeometries: THREE.BufferGeometry[] = [];
  const patch = { x: Number.NaN, z: Number.NaN };
  const anchors: Partial<Record<PaddyLabel, THREE.Vector3>> = {};

  /** Fields round ours on the same grid, planted a little earlier or later, or lying fallow. */
  const neighbours = (season: number): Plot[] => {
    const r = rng(907);
    const plots: Plot[] = [];
    const half = side / 2;
    const w = 34;
    const d = 26;
    const reach = 120;
    for (let x = -half - reach; x < half + reach; x += w) {
      for (let z = -half - reach; z < half + reach; z += d) {
        const x1 = Math.min(x + w, half + reach);
        const z1 = Math.min(z + d, half + reach);
        const inside = x1 > -half && x < half && z1 > -half && z < half;
        const k = r();
        const shift = between(r, -0.18, 0.12);
        if (inside) continue;
        plots.push({
          x0: x,
          z0: z,
          x1,
          z1,
          season: k < 0.14 ? null : Math.min(1, Math.max(0, season + shift)),
        });
      }
    }
    return plots;
  };

  // The canopy of our field round the near patch: rebuilt as the patch follows the view, which is
  // far cheaper than rebuilding the whole landscape.
  let frameMesh: THREE.Mesh | null = null;
  const buildFrame = (s: PaddyState): void => {
    if (frameMesh !== null) {
      scene.remove(frameMesh);
      frameMesh.geometry.dispose();
      frameMesh = null;
    }
    const near = nearBox();
    if (s.hectares <= 0) return;
    const season = s.days > 0 ? Math.min(1, Math.max(0, s.day / s.days)) : 0;
    const half = side / 2;
    const top = height * 0.88;
    const colour = colourOf(season);
    const cover = canopyCover(season);
    const { min, max } = near;
    const pieces: THREE.BufferGeometry[] = [];
    for (const [a, b, c, d] of [
      [-half, -half, half, min.y],
      [-half, max.y, half, half],
      [-half, min.y, min.x, max.y],
      [max.x, min.y, half, max.y],
    ] as const) {
      if (c - a > 0.01 && d - b > 0.01) pieces.push(canopyPiece(a, b, c, d, top, colour, cover));
    }
    if (pieces.length === 0) return;
    frameMesh = solid(new THREE.Mesh(merge(pieces, ["cover"]), canopy), false);
    scene.add(frameMesh);
  };

  /** Builds everything that changes with the inputs or the day, except the near hills. */
  const build = (s: PaddyState): void => {
    if (built !== null) {
      scene.remove(built);
      for (const g of builtGeometries) g.dispose();
      builtGeometries.length = 0;
    }
    const group = new THREE.Group();
    const season = s.days > 0 ? Math.min(1, Math.max(0, s.day / s.days)) : 0;
    const planted = s.hectares > 0;
    side = fieldSide(s.hectares);
    const half = side / 2;
    fieldWater = waterAt(s.water, season);
    height = plantHeight(s.water, season);
    const add = (g: THREE.BufferGeometry, m: THREE.Material, casts = false): void => {
      builtGeometries.push(g);
      group.add(solid(new THREE.Mesh(g, m), casts && !light));
    };

    const floors = new Map<THREE.Material, THREE.BufferGeometry[]>();
    const floor = (ground: Ground, g: THREE.BufferGeometry): void => {
      const m = ground === "cracked" ? cracked : mud;
      const list = floors.get(m);
      if (list === undefined) floors.set(m, [g]);
      else list.push(g);
    };
    const waters: THREE.BufferGeometry[] = [];
    const canopies: THREE.BufferGeometry[] = [];
    const edges: THREE.BufferGeometry[] = [];
    const bunds: THREE.BufferGeometry[] = [];
    const deep = s.water === "deep-water";

    const crop = (p: Plot, ownCanopy: boolean): void => {
      if (p.season === null) {
        floor("drained", flat(p.x0, p.z0, p.x1, p.z1, 0));
        return;
      }
      const w = waterAt(s.water, p.season);
      const h = plantHeight(s.water, p.season);
      floor(w.ground, flat(p.x0, p.z0, p.x1, p.z1, 0));
      if (!deep && w.depth > 0) waters.push(flat(p.x0, p.z0, p.x1, p.z1, w.depth));
      const colour = colourOf(p.season);
      const cover = canopyCover(p.season);
      const top = h * 0.88;
      // Our field's canopy is built round the near patch, where hills are drawn one by one.
      if (!ownCanopy) canopies.push(canopyPiece(p.x0, p.z0, p.x1, p.z1, top, colour, cover));
      const bottom = Math.max(w.depth, 0);
      const dark = colour.clone().multiplyScalar(0.9);
      const m = 0.3;
      edges.push(
        skirt(p.x0 + m, p.z1 - m, p.x1 - m, p.z1 - m, bottom, top, dark),
        skirt(p.x1 - m, p.z0 + m, p.x0 + m, p.z0 + m, bottom, top, dark),
        skirt(p.x0 + m, p.z0 + m, p.x0 + m, p.z1 - m, bottom, top, dark),
        skirt(p.x1 - m, p.z1 - m, p.x1 - m, p.z0 + m, bottom, top, dark),
      );
    };
    const bundAround = (p: Plot): void => {
      const bw = BUND.width;
      bunds.push(
        box(p.x1 - p.x0, BUND.height, bw, (p.x0 + p.x1) / 2, 0, p.z0),
        box(p.x1 - p.x0, BUND.height, bw, (p.x0 + p.x1) / 2, 0, p.z1),
        box(bw, BUND.height, p.z1 - p.z0, p.x0, 0, (p.z0 + p.z1) / 2),
        box(bw, BUND.height, p.z1 - p.z0, p.x1, 0, (p.z0 + p.z1) / 2),
      );
    };

    for (const p of neighbours(season)) {
      crop(p, false);
      if (!deep) bundAround(p);
    }
    const ours: Plot = {
      x0: -half,
      z0: -half,
      x1: half,
      z1: half,
      season: planted ? season : null,
    };
    crop(ours, planted);
    if (!deep) bundAround(ours);

    for (const [m, list] of floors) add(merge(list), m);
    if (waters.length > 0) add(merge(waters), water);
    if (canopies.length > 0) add(merge(canopies, ["cover"]), canopy);
    if (edges.length > 0) add(merge(edges), stems);
    if (bunds.length > 0) add(merge(bunds), bundEarth, true);
    // Deep water floods the whole plain; only homesteads and the crop stand above it.
    if (deep) {
      const flood = new THREE.PlaneGeometry(1600, 1600);
      flood.rotateX(-Math.PI / 2);
      flood.translate(0, Math.max(fieldWater.depth, 0.02), 0);
      add(metreUV(flood), water);
    }

    // A shallow tube well and its pump house at the corner, where irrigated fields take water.
    const irrigated =
      s.water === "continuous" || s.water === "single-drainage" || s.water === "multiple-drainage";
    delete anchors.pump;
    if (irrigated) {
      // As on the boro fields: a corrugated iron hut over the pump on the bund, and a brick
      // outlet tank the water spills from into the field.
      const px = -half - 3.2;
      const pz = half - 7;
      add(box(2.6, 0.2, 2.4, px, 0, pz), kit.concrete, true);
      add(box(2.4, 2.0, 2.2, px, 0.2, pz), hutWall, true);
      const roof = new THREE.PlaneGeometry(3.0, 2.8);
      roof.rotateX(-Math.PI / 2 + 0.1);
      roof.translate(px, 2.35, pz);
      add(metreUV(roof), kit.sheet, true);
      add(box(0.9, 1.7, 0.05, px + 1.23, 0.2, pz + 0.3, Math.PI / 2), kit.hole);
      const tx = px + 3.0;
      add(box(1.6, 0.75, 1.3, tx, 0, pz), kit.brick, true);
      add(box(1.3, 0.04, 1.0, tx, 0.62, pz), water);
      const pipe = new THREE.CylinderGeometry(0.07, 0.07, 1.6, 10);
      pipe.rotateZ(Math.PI / 2);
      pipe.translate(px + 1.6, 0.6, pz - 0.3);
      add(metreUV(pipe), kit.steel);
      anchors.pump = new THREE.Vector3(px, 2.9, pz);
    }

    // The field water tube farmers watch to time re-flooding under alternate wetting and drying.
    delete anchors.tube;
    if (s.water === "multiple-drainage" && planted) {
      const tube = new THREE.CylinderGeometry(0.05, 0.05, 0.55, 12, 1, true);
      const tx = -half + 9;
      const tz = half - 5;
      tube.translate(tx, 0.1, tz);
      add(metreUV(tube), pvc, true);
      anchors.tube = new THREE.Vector3(tx, 0.5, tz);
    }

    // The organic amendment, heaped on the bund before it was worked in.
    delete anchors.heap;
    if (s.amendment !== "none" && s.amendmentTonnes > 0) {
      const size = 0.8 + Math.log10(1 + s.amendmentTonnes) * 0.9;
      const hx = half - 8;
      const hz = half + 2.2;
      if (s.amendment === "straw-short" || s.amendment === "straw-long") {
        // A straw stack round a bamboo pole, as straw is kept in the villages.
        const body = new THREE.CylinderGeometry(size, size * 1.08, size * 1.4, 18);
        body.translate(hx, size * 0.7, hz);
        const cap = new THREE.ConeGeometry(size * 1.05, size * 1.1, 18);
        cap.translate(hx, size * 1.4 + size * 0.55, hz);
        add(metreUV(merge([metreUV(body), metreUV(cap)])), straw, true);
        const pole = new THREE.CylinderGeometry(0.04, 0.05, size * 3.2, 6);
        pole.translate(hx, size * 1.6, hz);
        add(metreUV(pole), kit.iron);
      } else {
        const material = s.amendment === "green-manure" ? greenStraw : dung;
        add(mound(size * 1.3, size * 0.8, hx, hz, 13, 0.2), material, true);
      }
      anchors.heap = new THREE.Vector3(
        hx,
        size * (s.amendment.startsWith("straw") ? 2.6 : 1) + 0.3,
        hz,
      );
    }

    scene.add(group);
    built = group;
    // No brickfield yard here: the countryside's own fields lie under the plots drawn.
    world.setYard(0, 0.5, 0.5);

    anchors.field = new THREE.Vector3(0, height + 1.2, 0);
    leaf.color.set(1, 1, 1);
    const [hr, hg, hb] = leafColour(Math.max(season, 0.8));
    head.color.setRGB(hr * 1.2, hg * 1.2, hb * 1.1);
    heads.visible = headsShown(season) > 0;
  };

  /** The square round the point looked at, inside the field, where hills are drawn one by one. */
  function nearBox(): THREE.Box2 {
    const half = side / 2;
    const size = Math.min(patchSize, side);
    const cx = THREE.MathUtils.clamp(controls.target.x, -half + size / 2, half - size / 2);
    const cz = THREE.MathUtils.clamp(controls.target.z, -half + size / 2, half - size / 2);
    patch.x = cx;
    patch.z = cz;
    return new THREE.Box2(
      new THREE.Vector2(cx - size / 2, cz - size / 2),
      new THREE.Vector2(cx + size / 2, cz + size / 2),
    );
  }

  const placeHills = (s: PaddyState): void => {
    const season = s.days > 0 ? Math.min(1, Math.max(0, s.day / s.days)) : 0;
    if (s.hectares <= 0) {
      hills.count = 0;
      heads.count = 0;
      return;
    }
    const box2 = nearBox();
    const spread = 0.35 + 0.75 * canopyCover(season);
    const shown = headsShown(season);
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const up = new THREE.Vector3(0, 1, 0);
    const p = new THREE.Vector3();
    const scale = new THREE.Vector3();
    const tintColour = new THREE.Color();
    const [lr, lg, lb] = leafColour(season);
    let n = 0;
    const i0 = Math.ceil(box2.min.x / HILL_STEP.along);
    const j0 = Math.ceil(box2.min.y / HILL_STEP.across);
    for (let i = i0; i * HILL_STEP.along < box2.max.x && n < maxHills; i += 1) {
      for (let j = j0; j * HILL_STEP.across < box2.max.y && n < maxHills; j += 1) {
        // Each hill keeps its own look wherever the patch moves: it is seeded by its place.
        const r = rng(((i * 73856093) ^ (j * 19349663)) >>> 0);
        p.set(
          i * HILL_STEP.along + between(r, -0.03, 0.03),
          0,
          j * HILL_STEP.across + between(r, -0.025, 0.025),
        );
        q.setFromAxisAngle(up, between(r, 0, Math.PI * 2));
        const k = between(r, 0.86, 1.12);
        scale.set(spread * k, height * between(r, 0.9, 1.06), spread * k);
        m.compose(p, q, scale);
        hills.setMatrixAt(n, m);
        heads.setMatrixAt(n, m);
        const v = between(r, 0.85, 1.12);
        hills.setColorAt(n, tintColour.setRGB(lr * v, lg * v, lb * v));
        n += 1;
      }
    }
    hills.count = n;
    heads.count = shown > 0 ? n : 0;
    hills.instanceMatrix.needsUpdate = true;
    heads.instanceMatrix.needsUpdate = true;
    if (hills.instanceColor !== null) hills.instanceColor.needsUpdate = true;
  };

  // Bubbles breaking the surface near the point looked at.
  interface Bubble {
    x: number;
    z: number;
    age: number;
    life: number;
  }
  const bubbles: Bubble[] = [];
  const random = rng(77);
  let owed = 0;
  const bubbleMatrix = new THREE.Matrix4();
  const bubbleColour = new THREE.Color();
  const updateBubbles = (delta: number): void => {
    const step = options.reducedMotion ? 0 : delta;
    const flooded = fieldWater.ground === "flooded" && fieldWater.depth > 0 && state !== null;
    const rate = flooded ? ratio * (light ? 9 : 20) : 0;
    owed += rate * step;
    const size = Math.min(patchSize, side) / 2;
    while (owed >= 1 && bubbles.length < maxRings) {
      owed -= 1;
      bubbles.push({
        x: patch.x + between(random, -size, size),
        z: patch.z + between(random, -size, size),
        age: 0,
        life: between(random, 1.2, 2.2),
      });
    }
    if (options.reducedMotion && bubbles.length === 0 && rate > 0) {
      for (let k = 0; k < Math.min(maxRings, rate); k += 1) {
        bubbles.push({
          x: patch.x + between(random, -size, size),
          z: patch.z + between(random, -size, size),
          age: between(random, 0, 1.5),
          life: 2,
        });
      }
    }
    if (!flooded) bubbles.length = 0;
    let n = 0;
    for (let i = bubbles.length - 1; i >= 0; i -= 1) {
      const b = bubbles[i];
      if (b === undefined) continue;
      b.age += step;
      if (b.age >= b.life) {
        bubbles.splice(i, 1);
        continue;
      }
      const t = b.age / b.life;
      const s = 0.04 + t * 0.4;
      bubbleMatrix.makeScale(s, 1, s).setPosition(b.x, fieldWater.depth + 0.004, b.z);
      rings.setMatrixAt(n, bubbleMatrix);
      const fade = (1 - t) * Math.min(1, t * 6) * 0.55;
      rings.setColorAt(n, bubbleColour.setRGB(fade, fade, fade));
      n += 1;
    }
    rings.count = n;
    rings.instanceMatrix.needsUpdate = true;
    if (rings.instanceColor !== null) rings.instanceColor.needsUpdate = true;
  };

  const viewFrom = new THREE.Vector3(-0.55, 0.34, 0.76).normalize();
  const frame = (instant: boolean): void => {
    const half = side / 2;
    const aim = new THREE.Vector3(-half + Math.min(14, half), 0.5, half - Math.min(14, half));
    stage.fly(aim.clone().addScaledVector(viewFrom, 30), aim, instant);
  };

  const labelPoint = (id: PaddyLabel): THREE.Vector3 | undefined => {
    if (state === null) return undefined;
    if (id === "water") {
      return new THREE.Vector3(
        patch.x + 3,
        Math.max(fieldWater.depth, 0) + height + 0.3,
        patch.z + 4,
      );
    }
    if (id === "bubbles") {
      if (ratio <= 0 || fieldWater.ground !== "flooded" || fieldWater.depth <= 0) return undefined;
      return new THREE.Vector3(
        patch.x - 3,
        Math.max(fieldWater.depth, 0) + height + 0.6,
        patch.z - 2,
      );
    }
    return anchors[id];
  };
  const IDS: readonly PaddyLabel[] = ["water", "bubbles", "tube", "pump", "heap", "field"];

  stage.onTick((delta, now) => {
    if (!options.reducedMotion) {
      world.update(now);
      time.value = now;
      ripples.offset.set(now * 0.004, now * 0.003);
    }
    // The near patch follows the view across the field.
    if (
      state !== null &&
      Math.hypot(controls.target.x - patch.x, controls.target.z - patch.z) > 3
    ) {
      buildFrame(state);
      placeHills(state);
    }
    updateBubbles(delta);
    const points: [PaddyLabel, THREE.Vector3][] = [];
    for (const id of IDS) {
      const at = labelPoint(id);
      if (at !== undefined) points.push([id, at]);
    }
    options.onFrame(stage.project(points));
  });

  let first = true;
  return {
    show(next) {
      const resized = state === null || fieldSide(next.hectares) !== fieldSide(state.hectares);
      state = next;
      if (first) {
        side = fieldSide(next.hectares);
        frame(true);
        first = false;
      } else if (resized) {
        side = fieldSide(next.hectares);
        frame(false);
      }
      build(next);
      buildFrame(next);
      placeHills(next);
      ratio = methaneRatio(
        next.tonnes,
        next.hectares,
        next.days,
        RICE_BASELINE.value,
        GWP.CH4.value,
      );
      stage.start();
    },
    frame() {
      frame(false);
    },
    dispose() {
      if (built !== null) for (const g of builtGeometries) g.dispose();
      frameMesh?.geometry.dispose();
      hillShape.dispose();
      headShape.dispose();
      ringShape.dispose();
      hills.dispose();
      heads.dispose();
      rings.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      world.dispose();
      kit.dispose();
      stage.dispose();
    },
  };
}
