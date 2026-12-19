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
import { irrigation } from "./irrigation";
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
  snapshot(): Promise<Blob>;
  overview(): void;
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
    shadowReach: 32,
    minDistance: 1.4,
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
    const c = tile === undefined ? t : t.clone();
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
  const bundEarth = kit.earth.clone();
  bundEarth.color = new THREE.Color(0.95, 1.05, 0.78);
  made(bundEarth);
  const ripples = keep(waterNormals(), 6);
  // Shallow, silty water: mostly sky reflected at a low angle, the mud showing through close up.
  const water = made(
    new THREE.MeshStandardMaterial({
      color: new THREE.Color(0.08, 0.102, 0.069),
      roughness: 0.04,
      metalness: 0,
      normalMap: ripples,
      normalScale: new THREE.Vector2(0.17, 0.17),
      transparent: true,
      opacity: 0.89,
      envMapIntensity: 1.1,
    }),
  );
  // The water reflects the same sky as the rest of the scene. A soft
  // footprint beneath each planted hill breaks up the specular reflection.
  const fieldExtent = { value: 0 };
  water.onBeforeCompile = (shader) => {
    shader.uniforms.skyMap = { value: assets.sky };
    shader.uniforms.fieldExtent = fieldExtent;
    shader.fragmentShader =
      `uniform sampler2D skyMap;
      uniform float fieldExtent;
    ` +
      shader.fragmentShader.replace(
        "#include <opaque_fragment>",
        `
      vec3 eye=normalize(vViewPosition);
      vec3 reflected=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      vec3 w=(vec4(-vViewPosition,0.0)*viewMatrix).xyz+cameraPosition;
      vec3 sky=texture2D(skyMap,equirectUv(reflected)).rgb;
      float fresnel=pow(clamp(1.0-dot(eye,normal),0.0,1.0),3.5);
      outgoingLight=mix(outgoingLight,sky*vec3(1.04,1.29,1.53),0.12+0.69*fresnel);
      vec2 cell=w.xz/vec2(0.2,0.25);
      vec2 radial=fract(cell+0.5)-0.5;
      float contact=1.0-smoothstep(0.025,0.49,length(radial));
      contact*=1.0-smoothstep(0.13,0.65,length(fwidth(cell)));
      if(max(abs(w.x),abs(w.z))<fieldExtent)outgoingLight*=1.0-0.64*contact;
      #include <opaque_fragment>`,
      );
  };
  const pump = irrigation(kit, water, light);
  scene.add(pump.group);
  const leaf = made(
    new THREE.MeshStandardMaterial({
      vertexColors: true,
      side: THREE.DoubleSide,
      roughness: 0.86,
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
      transparent: true,
      depthWrite: false,
      // The strokes are dark at their roots; lifted so far plots match the near hills.
      color: new THREE.Color(0.83, 0.81, 0.7),
    }),
  );
  const canopyPatch = new THREE.Vector4();
  const channel = { value: 0 };
  addCover(canopy, canopyPatch, time, channel);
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
  const hillShape = hillGeometry(3, light ? 9 : 13);
  const headShape = headGeometry(5);
  const ringShape = new THREE.PlaneGeometry(1, 1);
  ringShape.rotateX(-Math.PI / 2);
  const patchSize = light ? 17 : 23;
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
    if (!planted) bubbles.length = 0;
    const add = (g: THREE.BufferGeometry, m: THREE.Material, casts = false): void => {
      builtGeometries.push(g);
      const mesh = solid(new THREE.Mesh(g, m), casts);
      if (m === canopy) mesh.renderOrder = 2;
      group.add(mesh);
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
      const top = Math.max(h * 0.74, w.depth + 0.08);
      // The central canopy fades under the individually drawn hills.
      const margin = deep ? 0 : Math.min(0.29, (p.x1 - p.x0) * 0.4, (p.z1 - p.z0) * 0.4);
      canopies.push(
        canopyPiece(p.x0 + margin, p.z0 + margin, p.x1 - margin, p.z1 - margin, top, colour, cover),
      );
      if (ownCanopy) return;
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
    pump.group.visible = irrigated;
    channel.value = irrigated ? 0.44 : 0;
    if (irrigated) {
      pump.group.position.set(-half - 3.2, 0, half - 7);
      anchors.pump = pump.group.position.clone().setY(2.86);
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
    world.setYard(0, 0.5, 0.5, half);
    fieldExtent.value = planted ? half : 0;

    anchors.field = new THREE.Vector3(0, height + 1.2, 0);
    leaf.color.set(1, 1, 1);
    const [hr, hg, hb] = leafColour(Math.max(season, 0.8));
    head.color.setRGB(hr * 1.2, hg * 1.2, hb * 1.1);
  };

  /** The square round the point looked at, inside the field, where hills are drawn one by one. */
  function nearBox(): THREE.Box2 {
    const half = side / 2;
    const size = Math.min(patchSize, side);
    const cx = THREE.MathUtils.clamp(controls.target.x, -half + size / 2, half - size / 2);
    const cz = THREE.MathUtils.clamp(controls.target.z, -half + size / 2, half - size / 2);
    return new THREE.Box2().setFromCenterAndSize(
      new THREE.Vector2(cx, cz),
      new THREE.Vector2(size, size),
    );
  }

  function setPatch(bounds: THREE.Box2): void {
    patch.x = (bounds.min.x + bounds.max.x) / 2;
    patch.z = (bounds.min.y + bounds.max.y) / 2;
    canopyPatch.set(patch.x, patch.z, Math.min(side, patchSize) / 2, side / 2);
  }

  const placeHills = (s: PaddyState): void => {
    const season = s.days > 0 ? Math.min(1, Math.max(0, s.day / s.days)) : 0;
    const box2 = nearBox();
    setPatch(box2);
    if (s.hectares <= 0) {
      hills.count = 0;
      heads.count = 0;
      return;
    }
    const spread = 0.15 + 0.45 * canopyCover(season);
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
        if (Math.max(Math.abs(p.x), Math.abs(p.z)) > side / 2 - 0.36) continue;
        // Leave the inlet channel beneath the distribution box clear of stalks.
        if (Math.abs(p.z - side / 2 + 7) < channel.value && p.x < -side / 2 + 16) continue;
        q.setFromAxisAngle(up, between(r, 0, Math.PI * 2));
        const k = between(r, 0.75, 1.18);
        // Thin only the internal edges of the moving patch. The edges next
        // to a bund always retain full-size plants.
        const edgeX = Math.abs(p.x - patch.x);
        const edgeZ = Math.abs(p.z - patch.z);
        const radius = canopyPatch.z;
        const extent = Math.max(
          Math.abs(patch.x + Math.sign(p.x - patch.x) * radius) < side / 2 - 0.01 ? edgeX : 0,
          Math.abs(patch.z + Math.sign(p.z - patch.z) * radius) < side / 2 - 0.01 ? edgeZ : 0,
        );
        const growth = 1 - THREE.MathUtils.smoothstep(extent / radius, 0.64, 1);
        const width = spread * k * growth;
        scale.set(width, height * between(r, 0.9, 1.06) * (0.67 + 0.33 * growth), width);
        m.compose(p, q, scale);
        hills.setMatrixAt(n, m);
        if (shown > 0) heads.setMatrixAt(n, m.scale(new THREE.Vector3(shown, 1, shown)));
        const v =
          between(r, 0.71, 1.14) * (0.95 + 0.16 * Math.sin(p.x * 1.3) * Math.cos(p.z * 0.84));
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
    const flooded =
      fieldWater.ground === "flooded" &&
      fieldWater.depth > 0 &&
      state !== null &&
      state.hectares > 0;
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

  const frame = (instant: boolean): void => {
    const half = side / 2;
    const tight = THREE.MathUtils.clamp(1.7 - stage.camera.aspect, 0, 1);
    const aim = new THREE.Vector3(-half + 1.65 - 4.35 * tight, 0.55, half - 10.3 + 1.95 * tight);
    stage.fly(new THREE.Vector3(-half + 8.1 + 1.0 * tight, 3.6, half - 0.65), aim, instant);
  };

  const labelPoint = (id: PaddyLabel): THREE.Vector3 | undefined => {
    if (state === null) return undefined;
    if (id === "water" && controls.getDistance() > 30)
      return new THREE.Vector3(side * 0.26, height + 0.2, side * 0.25);
    if (id === "bubbles" && controls.getDistance() > 30) return undefined;
    if (id === "water") {
      return new THREE.Vector3(
        patch.x - canopyPatch.z + (stage.camera.aspect < 1.25 ? 3.1 : 4.5),
        Math.max(fieldWater.depth, 0) + 0.12,
        patch.z + canopyPatch.z - (channel.value > 0 ? 7 : 5.7),
      );
    }
    if (id === "bubbles") {
      if (ratio <= 0 || fieldWater.ground !== "flooded" || fieldWater.depth <= 0) return undefined;
      return new THREE.Vector3(
        patch.x - canopyPatch.z + 6.2,
        Math.max(fieldWater.depth, 0) + 0.2,
        patch.z + canopyPatch.z - 11.5,
      );
    }
    return anchors[id];
  };
  const IDS: readonly PaddyLabel[] = ["field", "pump", "tube", "heap", "water", "bubbles"];

  stage.onTick((delta, now) => {
    if (!options.reducedMotion) {
      world.update(now);
      time.value = now;
      ripples.offset.set(now * 0.004, now * 0.003);
    }
    // The near patch follows the view across the field.
    const limit = Math.max(0, (side - patchSize) / 2);
    const centreX = THREE.MathUtils.clamp(controls.target.x, -limit, limit);
    const centreZ = THREE.MathUtils.clamp(controls.target.z, -limit, limit);
    if (state !== null && Math.hypot(centreX - patch.x, centreZ - patch.z) > 2) placeHills(state);
    const eye = stage.camera.position;
    const close =
      (eye.x - patch.x) ** 2 + eye.y ** 2 + (eye.z - patch.z) ** 2 < (patchSize + 30) ** 2;
    hills.visible = close;
    heads.visible = close && heads.count > 0;
    rings.visible = close;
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
    snapshot: stage.snapshot,
    frame() {
      frame(false);
    },
    overview() {
      const target = new THREE.Vector3(0, 0.55, 0);
      const distance = side * Math.max(1.6, 1.92 / stage.camera.aspect);
      stage.fly(
        new THREE.Vector3(-0.26, 0.63, 0.73).normalize().multiplyScalar(distance),
        target,
        false,
      );
    },
    dispose() {
      if (built !== null) for (const g of builtGeometries) g.dispose();
      pump.dispose();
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
