import * as THREE from "three";
import { mergeVertices } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { fbm } from "../twin/noise";
import { between, rng } from "../twin/random";
import { buildVillage } from "../twin/village";
import type { KilnModel } from "./kiln";
import type { Kit } from "./kit";
import { box, merge, metreUV, mound, solid, tint } from "./shapes";
import { dryingRows } from "./sizes";

/**
 * Everything round the kiln. The countryside (fields, homesteads, groves) is built once; the
 * brickfield yard (drying rows, fired stacks, coal, clay, the workers' huts) is rebuilt for each
 * kiln. All of it is drawn: it shows what a brickfield on farmland in the dry season looks like,
 * not any real place.
 */

interface Disposable {
  dispose(): void;
}

export type YardAnchor = "hacks" | "stacks" | "coal";

export interface World {
  readonly group: THREE.Group;
  /** Moves the bare, dusty yard so it surrounds the kiln shown. */
  setYard(centreZ: number, halfX: number, halfZ: number): void;
  dispose(): void;
}

export interface Site {
  readonly group: THREE.Group;
  readonly anchors: Partial<Record<YardAnchor, THREE.Vector3>>;
  dispose(): void;
}

const HOMES = 7;

/**
 * Fields round the yard, painted in the ground shader: stubble from the monsoon harvest, ploughed
 * earth, mustard in flower and boro rice seedlings in standing water, as in the winter months when
 * brickfields fire. Plots sit on a turned grid between bare earth bunds.
 */
const FIELD_GLSL = /* glsl */ `
uniform vec4 uYard;
uniform vec4 uHomes[${String(HOMES)}];
varying vec3 vFieldPos;
float fieldHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fieldNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fieldHash(i), fieldHash(i + vec2(1.0, 0.0)), f.x),
             mix(fieldHash(i + vec2(0.0, 1.0)), fieldHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float fieldWet = 0.0;
vec3 fieldColour(vec2 p, vec3 base) {
  float detail = dot(base, vec3(0.299, 0.587, 0.114)) / 0.3;
  float macro = fieldNoise(p * 0.018) * 0.6 + fieldNoise(p * 0.07) * 0.4;
  vec3 earth = base * (0.82 + macro * 0.36);
  vec2 q = abs(p - uYard.xy) - uYard.zw;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  d += (fieldNoise(p * 0.04) - 0.5) * 24.0;
  float fields = smoothstep(2.0, 26.0, d);
  // Trodden dry earth is paler and greyer than the photographed mud; brick dust warms it a
  // little nearest the kiln.
  float grey = dot(earth, vec3(0.299, 0.587, 0.114));
  earth = mix(earth, vec3(grey) * vec3(1.06, 1.0, 0.9), 0.45);
  earth = mix(earth, earth * vec3(1.08, 0.97, 0.9), (1.0 - smoothstep(-30.0, 6.0, d)) * 0.5);
  float a = 0.18;
  vec2 g = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  // Rows of plots, each row shifted, and some plots split in two: holdings are small and uneven.
  vec2 size = vec2(44.0, 28.0);
  float rowId = floor(g.y / size.y);
  g.x += fieldHash(vec2(rowId, 3.0)) * size.x;
  vec2 id = floor(g / size);
  vec2 f = fract(g / size);
  vec2 span = size;
  float split = fieldHash(id + 5.0);
  if (split > 0.55) {
    float at = 0.35 + 0.3 * fieldHash(id + 9.0);
    if (f.x < at) { f.x /= at; span.x *= at; id += 0.25; }
    else { f.x = (f.x - at) / (1.0 - at); span.x *= 1.0 - at; id += 0.5; }
  }
  // Bunds wander a little, as they are built by hand.
  vec2 e = min(f, 1.0 - f) * span + (fieldNoise(p * 0.3) - 0.5) * 0.5;
  float bund = 1.0 - smoothstep(0.3, 0.85, min(e.x, e.y));
  float h = fieldHash(id + 17.0);
  vec3 crop;
  float wet = 0.0;
  if (h < 0.34) crop = vec3(0.56, 0.5, 0.37);
  else if (h < 0.52) crop = vec3(0.4, 0.34, 0.27);
  else if (h < 0.6) crop = vec3(0.64, 0.56, 0.2);
  else if (h < 0.85) { crop = vec3(0.3, 0.42, 0.19); wet = 1.0; }
  else crop = vec3(0.43, 0.45, 0.29);
  float patchy = fieldNoise(p * 0.11 + id * 7.0) * 0.6 + fieldNoise(p * 0.5) * 0.4;
  vec3 plot = crop * (0.7 + 0.6 * detail) * (0.82 + patchy * 0.32);
  plot *= 0.95 + 0.05 * (0.5 + 0.5 * sin(g.y * 3.6 + h * 20.0));
  // Water shows between the seedlings.
  plot = mix(plot, vec3(0.17, 0.2, 0.17), wet * 0.4 * (0.5 + 0.5 * patchy));
  plot = mix(plot, earth * 0.96, bund);
  vec3 c = mix(earth, plot, fields);
  // Homestead ground: trodden earth and grass under the trees.
  for (int i = 0; i < ${String(HOMES)}; i++) {
    vec4 home = uHomes[i];
    float k = 1.0 - smoothstep(home.z * 0.8, home.z + 14.0, length(p - home.xy));
    c = mix(c, base * vec3(0.78, 0.86, 0.6) * (0.85 + macro * 0.3), k);
    wet *= 1.0 - k;
  }
  // Cart and truck tracks worn across the yard, smoother and darker than the loose earth.
  float worn = 1.0 - smoothstep(1.0, 2.4, abs(p.x - uYard.z * 0.55 + sin(p.y * 0.035) * 7.0));
  worn = max(worn, 1.0 - smoothstep(1.0, 2.4, abs(p.y - uYard.y - uYard.w * 0.62 + sin(p.x * 0.03) * 5.0)));
  float yardOnly = 1.0 - fields;
  c = mix(c, c * vec3(0.8, 0.78, 0.76), worn * yardOnly * (0.6 + 0.4 * fieldNoise(p * 0.4)));
  fieldWet = wet * (1.0 - bund) * fields;
  return c;
}
`;

function fieldShader(
  material: THREE.MeshStandardMaterial,
  yard: THREE.Vector4,
  homes: THREE.Vector4[],
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uYard = { value: yard };
    shader.uniforms.uHomes = { value: homes };
    shader.vertexShader = `varying vec3 vFieldPos;\n${shader.vertexShader}`.replace(
      "#include <fog_vertex>",
      "#include <fog_vertex>\nvFieldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;",
    );
    shader.fragmentShader = `${FIELD_GLSL}\n${shader.fragmentShader}`
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\ndiffuseColor.rgb = fieldColour(vFieldPos.xz, diffuseColor.rgb);",
      )
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, fieldWet * 0.8);",
      );
  };
  material.customProgramCacheKey = () => "kiln-fields";
}

/** A tree crown: a lumpy ball, darker underneath. */
function crown(seed: number): THREE.BufferGeometry {
  const ball = new THREE.IcosahedronGeometry(1, 3);
  ball.deleteAttribute("normal");
  ball.deleteAttribute("uv");
  // Shared corners, so the crown shades smoothly instead of in facets.
  const g = mergeVertices(ball);
  ball.dispose();
  const p = g.attributes.position;
  if (p !== undefined) {
    const colours = new Float32Array(p.count * 3);
    for (let i = 0; i < p.count; i += 1) {
      const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i));
      const n = fbm(v.x * 1.6 + 3, v.z * 1.6 + v.y * 1.3, 4, seed);
      v.multiplyScalar(1 + (n - 0.5) * 0.7);
      v.y *= 0.78;
      p.setXYZ(i, v.x, v.y, v.z);
      const shade = 0.5 + 0.5 * THREE.MathUtils.smoothstep(v.y, -0.7, 0.6);
      colours[i * 3] = shade;
      colours[i * 3 + 1] = shade;
      colours[i * 3 + 2] = shade;
    }
    g.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  }
  g.computeVertexNormals();
  return g;
}

export function buildWorld(kit: Kit, light: boolean): World {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const r = rng(2026);

  // Homesteads on raised ground among the fields, as villages stand above flood level.
  const homes: THREE.Vector4[] = [];
  for (let i = 0; i < HOMES; i += 1) {
    const angle = (i / HOMES) * Math.PI * 2 + between(r, -0.3, 0.3);
    const d = between(r, 240, 430);
    homes.push(new THREE.Vector4(Math.cos(angle) * d, Math.sin(angle) * d, between(r, 26, 40), 0));
  }
  const raise = (x: number, z: number): number => {
    let y = 0;
    for (const h of homes) {
      const d = Math.hypot(x - h.x, z - h.y);
      y = Math.max(y, 0.9 * (1 - THREE.MathUtils.smoothstep(d, h.z, h.z + 18)));
    }
    return y;
  };

  const size = 1600;
  const segments = light ? 120 : 200;
  const plane = new THREE.PlaneGeometry(size, size, segments, segments);
  plane.rotateX(-Math.PI / 2);
  const p = plane.attributes.position;
  if (p !== undefined) {
    for (let i = 0; i < p.count; i += 1) p.setY(i, raise(p.getX(i), p.getZ(i)) - 0.02);
  }
  plane.computeVertexNormals();
  metreUV(plane);
  const yard = new THREE.Vector4(0, 0, 80, 60);
  const fieldMaterial = kit.earth.clone();
  fieldShader(fieldMaterial, yard, homes);
  const ground = new THREE.Mesh(plane, fieldMaterial);
  ground.receiveShadow = true;
  group.add(ground);
  disposables.push(plane, fieldMaterial);

  const BUILT = 1;
  const GROVE = 2;
  const village = buildVillage({
    seed: 71,
    keepClear: 170,
    reach: 520,
    light,
    groundAt: (x, z) => raise(x, z) + 0.2,
    cover: (x, z) => {
      for (const h of homes) {
        const d = Math.hypot(x - h.x, z - h.y);
        if (d < h.z) return BUILT;
        if (d < h.z + 30) return GROVE;
      }
      return 0;
    },
    built: BUILT,
    grove: GROVE,
    water: 3,
    canopyFrom: 10_000,
  });
  group.add(village.group);
  disposables.push(...village.disposables);

  // Groves round the homesteads and a few trees standing alone on the bunds.
  const crownGeometry = crown(5);
  const trunkGeometry = new THREE.CylinderGeometry(0.18, 0.32, 1, 7);
  trunkGeometry.translate(0, 0.5, 0);
  const leaf = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.88 });
  const bark = new THREE.MeshStandardMaterial({ color: "#4a3d31", roughness: 0.95 });
  disposables.push(crownGeometry, trunkGeometry, leaf, bark);
  const GREENS = ["#33472a", "#3b4f2c", "#4a5b33", "#2c3d22", "#425430"] as const;
  const crowns: { m: THREE.Matrix4; c: THREE.Color }[] = [];
  const trunks: THREE.Matrix4[] = [];
  const plant = (x: number, z: number): void => {
    const y = raise(x, z);
    const spread = between(r, 3.5, 7.5);
    const stem = between(r, 2.5, 6.5);
    const q = new THREE.Quaternion().setFromAxisAngle(
      new THREE.Vector3(0, 1, 0),
      between(r, 0, 6.3),
    );
    const green = new THREE.Color(GREENS[Math.floor(r() * GREENS.length)] ?? GREENS[0]);
    // A crown is several masses of leaves, not one ball.
    const lumps = 3 + Math.floor(r() * 3);
    for (let k = 0; k < lumps; k += 1) {
      const a = between(r, 0, Math.PI * 2);
      const out = k === 0 ? 0 : between(r, 0.35, 0.7) * spread;
      const s = spread * (k === 0 ? 0.75 : between(r, 0.45, 0.65));
      crowns.push({
        m: new THREE.Matrix4().compose(
          new THREE.Vector3(
            x + Math.cos(a) * out,
            y + stem + spread * (k === 0 ? 0.7 : between(r, 0.3, 0.6)),
            z + Math.sin(a) * out,
          ),
          q,
          new THREE.Vector3(s, s * between(r, 0.75, 1), s),
        ),
        c: green.clone().multiplyScalar(between(r, 0.85, 1.12)),
      });
    }
    trunks.push(
      new THREE.Matrix4().compose(
        new THREE.Vector3(x, y, z),
        q,
        new THREE.Vector3(spread * 0.18, stem + spread * 0.4, spread * 0.18),
      ),
    );
  };
  const perHome = light ? 16 : 34;
  for (const h of homes) {
    for (let k = 0; k < perHome; k += 1) {
      const a = between(r, 0, Math.PI * 2);
      const d = Math.sqrt(r()) * (h.z + 26);
      const x = h.x + Math.cos(a) * d;
      const z = h.y + Math.sin(a) * d;
      // Leave the courtyards open.
      if (d < h.z * 0.45) continue;
      plant(x, z);
    }
  }
  for (let k = 0; k < (light ? 25 : 60); k += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = between(r, 170, 520);
    plant(Math.cos(a) * d, Math.sin(a) * d);
  }
  // The line of village groves that closes every view across the plains.
  const belt = light ? 70 : 150;
  for (let k = 0; k < belt; k += 1) {
    const a = (k / belt) * Math.PI * 2 + between(r, -0.02, 0.02);
    const d = between(r, 560, 720);
    for (let j = 0; j < 3; j += 1) {
      plant(Math.cos(a) * d + between(r, -14, 14), Math.sin(a) * d + between(r, -14, 14));
    }
  }
  const crownMesh = new THREE.InstancedMesh(crownGeometry, leaf, crowns.length);
  crowns.forEach((c, i) => {
    crownMesh.setMatrixAt(i, c.m);
    crownMesh.setColorAt(i, c.c);
  });
  const trunkMesh = new THREE.InstancedMesh(trunkGeometry, bark, trunks.length);
  trunks.forEach((m, i) => {
    trunkMesh.setMatrixAt(i, m);
  });
  for (const mesh of [crownMesh, trunkMesh]) {
    mesh.castShadow = !light;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(mesh);
  }

  return {
    group,
    setYard(centreZ, halfX, halfZ) {
      yard.set(0, centreZ, halfX, halfZ);
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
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

  // Green bricks drying in long rows (hacks): more rows for more bricks, drawn, not counted.
  const rows = dryingRows(bricks);
  const hackParts: THREE.BufferGeometry[] = [];
  const blockA = Math.min(rows, 12);
  const rowLength = 30;
  const ax = 12;
  for (let k = 0; k < rows; k += 1) {
    const inA = k < blockA;
    const x = inA ? ax : -reach.x + 18;
    const z = front + 1 + (inA ? k : k - blockA + 7) * 1.9;
    // The newest row is still being built.
    const height = k === rows - 1 ? between(r, 0.4, 0.7) : between(r, 0.95, 1.1);
    hackParts.push(box(rowLength, height, 0.6, x, 0, z));
  }
  if (hackParts.length > 0) add(merge(hackParts), kit.hack);

  // Freshly moulded bricks laid flat to dry before they are stacked.
  const laid = new THREE.PlaneGeometry(26, 10);
  laid.rotateX(-Math.PI / 2);
  laid.translate(-reach.x + 18, 0.035, front + 6);
  add(metreUV(laid), kit.moulded, false);

  // Clay for moulding, and the coal for the season.
  add(mound(6, 2.2, -reach.x - 8, front + 8, 3), kit.clay);
  add(mound(6, 3.4, -reach.x - 13, -6, 7, 0.14), kit.coal);
  add(mound(3.6, 2.1, -reach.x - 6, 6, 9, 0.14), kit.coal);

  // Fired bricks stacked for sale beyond the far end of the kiln.
  const stacks: THREE.BufferGeometry[] = [];
  const count = Math.min(40, Math.max(4, Math.round(rows * 1.6)));
  const cols = 4;
  const baseX = reach.x + 7;
  for (let k = 0; k < count; k += 1) {
    const c = k % cols;
    const row = Math.floor(k / cols);
    const h = between(r, 1.0, 1.6);
    const g = box(2.6, h, 1.5, baseX + c * 3.6, 0, -14 + row * 2.6);
    const shade = between(r, 0.82, 1.08);
    stacks.push(tint(g, new THREE.Color(shade, shade * between(r, 0.95, 1), shade * 0.97)));
  }
  add(merge(stacks), kit.stack);

  // Workers' huts in a line behind the kiln: brick walls, a sloping sheet roof.
  const walls: THREE.BufferGeometry[] = [];
  const roofs: THREE.BufferGeometry[] = [];
  const doors: THREE.BufferGeometry[] = [];
  const hz = -(reach.back + 16);
  for (let k = 0; k < 8; k += 1) {
    const x = -32 + k * 8.4;
    walls.push(box(4.6, 2.2, 3.6, x, 0, hz));
    const roof = new THREE.PlaneGeometry(5.4, 4.3);
    roof.rotateX(-Math.PI / 2 + 0.16);
    roof.translate(x, 2.55, hz);
    roofs.push(metreUV(roof));
    const door = new THREE.PlaneGeometry(0.9, 1.8);
    door.translate(x - 0.9, 0.9, hz + 1.81);
    doors.push(door);
  }
  add(merge(walls), kit.brick);
  add(merge(roofs), kit.sheet);
  add(merge(doors), kit.hole, false);

  // A pit left by digging clay, holding water.
  const pond = new THREE.Shape();
  const pr = 17;
  for (let i = 0; i <= 40; i += 1) {
    const a = (i / 40) * Math.PI * 2;
    const k = pr * (0.75 + fbm(Math.cos(a) * 1.5 + 5, Math.sin(a) * 1.5, 3, 4) * 0.5);
    const x = Math.cos(a) * k * 1.5;
    const y = Math.sin(a) * k;
    if (i === 0) pond.moveTo(x, y);
    else pond.lineTo(x, y);
  }
  const water = new THREE.ShapeGeometry(pond, 6);
  water.rotateX(-Math.PI / 2);
  water.translate(reach.x + 34, 0.04, hz - 18);
  const rim = water.clone();
  rim.scale(1.12, 1, 1.15);
  const wx = reach.x + 34;
  const wz = hz - 18;
  rim.translate(wx * -0.12, -0.015, wz * -0.15);
  const waterMaterial = new THREE.MeshStandardMaterial({
    color: "#3a3f30",
    roughness: 0.14,
    metalness: 0,
    envMapIntensity: 0.65,
  });
  const mud = kit.earth.clone();
  mud.color = new THREE.Color(0.5, 0.45, 0.4);
  disposables.push(waterMaterial, mud);
  add(metreUV(rim), mud, false);
  add(water, waterMaterial, false);

  return {
    group,
    anchors: {
      hacks: new THREE.Vector3(ax, 1.6, front + 1 + Math.min(rows, 12) * 1.2),
      stacks: new THREE.Vector3(baseX + 5.4, 2.2, -14 + Math.ceil(count / cols) * 1.3),
      coal: new THREE.Vector3(-reach.x - 14, 3.6, -6),
    },
    dispose() {
      for (const g of geometries) g.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
