import * as THREE from "three";
import { fbm } from "../twin/noise";
import { between, rng } from "../twin/random";
import { waterNormals } from "../twin/textures";
import { buildVillage, thatch } from "../twin/village";
import { createFlock } from "./birds";
import { buildGrove, type TreeKind, type TreeSpot } from "./grove";
import { merge, metreUV, solid } from "./shapes";

/**
 * The countryside round every emission view, as the plains look in the dry season when kilns
 * fire and boro rice is grown: small plots of rice in standing water, mustard, stubble and
 * ploughed earth between hand-built bunds; homesteads raised on earth plinths with their ponds,
 * straw stacks, banana, betel nut and fruit trees; a raised village road lined with planted
 * trees and an electric line; and the grove line of the next villages closing the view. All of
 * it is drawn, not any real place.
 */

interface Disposable {
  dispose(): void;
}

export interface CountryOptions {
  readonly earth: THREE.MeshStandardMaterial;
  readonly leaves: HTMLImageElement;
  readonly bark: { readonly map: THREE.Texture; readonly normal: THREE.Texture };
  readonly light: boolean;
  /** Radius round the centre left open for the site: no homestead, grove or road inside it. */
  readonly keepClear: number;
}

export interface World {
  readonly group: THREE.Group;
  /** Moves the bare, trodden yard so it surrounds what the view shows. */
  setYard(centreZ: number, halfX: number, halfZ: number, fieldHalf?: number): void;
  /** Wind in the trees and ripples on the ponds. */
  update(now: number): void;
  dispose(): void;
}

const HOMES = 14;

/**
 * Plot colours are linear-light values worked out from photographed sRGB colours, so the rice
 * reads as the saturated green of the plains, not a pastel.
 */
const FIELD_GLSL = /* glsl */ `
uniform vec4 uYard;
uniform vec4 uHomes[${String(HOMES)}];
uniform vec4 uPonds[${String(HOMES)}];
varying vec3 vFieldPos;
float fieldWet = 0.0;
float fieldHeight = 0.0;
float fieldHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float fieldNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(fieldHash(i), fieldHash(i + vec2(1.0, 0.0)), f.x),
             mix(fieldHash(i + vec2(0.0, 1.0)), fieldHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
vec3 fromSrgb(vec3 c) { return pow(c, vec3(2.2)); }
vec3 fieldColour(vec2 p, vec3 base) {
  float detail = clamp(dot(base, vec3(0.299, 0.587, 0.114)) / 0.3, 0.55, 1.6);
  float macro = fieldNoise(p * 0.018) * 0.6 + fieldNoise(p * 0.07) * 0.4;

  // The yard: dry, trodden earth, pale and grey with dust, a little warmer near the kiln.
  vec2 q = abs(p - uYard.xy) - uYard.zw;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
  d += (fieldNoise(p * 0.04) - 0.5) * 16.0;
  float fields = smoothstep(1.0, 7.0, d);
  float grey = dot(base, vec3(0.299, 0.587, 0.114));
  vec3 yard = mix(base, vec3(grey) * vec3(1.06, 1.0, 0.88), 0.6) * (1.3 + macro * 0.35);
  yard = mix(yard, yard * vec3(1.06, 0.97, 0.9), (1.0 - smoothstep(-30.0, 6.0, d)) * 0.5);

  // Plots on a turned grid, rows shifted and some plots split: holdings are small and uneven.
  // Fine wheel ruts over larger patches of compacted, wet and dusty clay.
  float grit = fieldNoise(p*0.45)*0.55 + fieldNoise(p*1.8)*0.28 + fieldNoise(p*5.0)*0.17;
  float pebbles = fieldNoise(p*14.0);
  float dust = fieldNoise(p*0.085+grit*0.5);
  float fine=1.0-smoothstep(0.02,0.17,length(fwidth(p)));
  yard *= (0.78+0.36*dust)*(1.0+fine*0.42*(pebbles-0.5));
  yard = mix(yard,yard*vec3(0.58,0.53,0.46),smoothstep(0.61,0.8,0.6*dust+0.4*grit));
  float track = abs(abs(p.y - 19.5 - sin(0.098*p.x)*0.8 - p.x*0.02) - 0.85);
  track = min(track,abs(abs(p.x-43.5-sin(0.09*p.y)*1.8)-0.85));
  float wear = 1.0-smoothstep(0.1,0.38,track+grit*0.10);
  yard *= mix(vec3(0.61,0.49,0.41),vec3(1.31,1.11,0.91),smoothstep(0.14,0.86,grit*0.52+macro*0.48));
  yard *= 1.0-wear*0.32;
  yard *= mix(0.78,1.07,smoothstep(0.22,0.64,fieldNoise(p*0.112)+grit*0.32));
  // Break up the dusty verge with irregular patches of ground cover.
  float grassLine = smoothstep(-7.5,2.0,d+grit*5.0-3.0)*smoothstep(0.27,0.63,grit*0.52+dust*0.48);
  yard=mix(yard,fromSrgb(vec3(0.37,0.41,0.18))*detail,grassLine);
  float a = 0.18;
  vec2 g = mat2(cos(a), -sin(a), sin(a), cos(a)) * p;
  g += vec2(5.0*sin(p.y*0.036),3.0*sin(p.x*0.047)) + (fieldNoise(p*0.07)-0.5)*1.6;
  vec2 size = vec2(44.0, 28.0);
  float rowId = floor(g.y / size.y);
  g.x += fieldHash(vec2(rowId, 3.0)) * size.x;
  vec2 id = floor(g / size);
  vec2 f = fract(g / size);
  vec2 span = size;
  if (fieldHash(id + 5.0) > 0.55) {
    float at = 0.35 + 0.3 * fieldHash(id + 9.0);
    if (f.x < at) { f.x /= at; span.x *= at; id += 0.25; }
    else { f.x = (f.x - at) / (1.0 - at); span.x *= 1.0 - at; id += 0.5; }
  }
  vec2 e = min(f, 1.0 - f) * span + (fieldNoise(p * 0.3) - 0.5) * 0.5;
  float edge = min(e.x, e.y);
  float bund = 1.0 - smoothstep(0.25, 0.7, edge);
  // Neighbouring plots tend to carry the same crop, as one canal or one pump serves them.
  float zone = fieldNoise(id * 0.21 + 3.0);
  float h = clamp(zone * 0.8 + fieldHash(id + 17.0) * 0.36 - 0.08, 0.0, 0.999);
  float patchy = fieldNoise(p * 0.11 + id * 7.0) * 0.6 + fieldNoise(p * 0.5) * 0.4;
  // Planting rows a quarter metre apart, faded out where they would shimmer.
  float rowLines = 0.5 + 0.5 * sin(g.x * 25.0);
  float rowsSeen = 1.0 - smoothstep(0.06, 0.22, fwidth(g.x));
  // Standing water seen at a low angle is mostly sky, silvered and a little brown with silt.
  vec3 water = fromSrgb(vec3(0.44, 0.47, 0.48));
  vec3 crop;
  float wet = 0.0;
  float rough = 0.0;
  if (h < 0.32) {
    // Boro seedlings a few weeks after transplanting: green rows over standing water.
    vec3 leaf = fromSrgb(vec3(0.46, 0.6, 0.2));
    float cover = mix(0.62, rowLines, rowsSeen) * (0.8 + patchy * 0.4);
    crop = mix(water, leaf, clamp(cover, 0.0, 1.0));
    wet = 1.0 - clamp(cover, 0.0, 1.0);
  } else if (h < 0.52) {
    // Boro rice closing its rows: a deep, even green.
    crop = fromSrgb(vec3(0.3, 0.46, 0.13)) * (0.85 + patchy * 0.3);
    crop = mix(crop, crop * 1.25, rowLines * rowsSeen * 0.3);
    wet = 0.1;
  } else if (h < 0.55) {
    // Just puddled and flooded, ready for transplanting: mud breaks the water in places.
    float mud = smoothstep(0.35, 0.75, patchy);
    crop = mix(water, fromSrgb(vec3(0.34, 0.29, 0.22)), mud);
    wet = 1.0 - mud;
  } else if (h < 0.68) {
    // Vegetables and grazing grass.
    crop = fromSrgb(vec3(0.4, 0.47, 0.22)) * (0.8 + patchy * 0.35);
  } else if (h < 0.82) {
    // Stubble left from the monsoon rice.
    crop = fromSrgb(vec3(0.56, 0.50, 0.35)) * (0.85 + patchy * 0.3);
    crop = mix(crop, crop * 0.82, rowLines * rowsSeen * 0.5);
    rough = 0.02;
  } else if (h < 0.9) {
    // Ploughed earth, furrowed.
    crop = fromSrgb(vec3(0.47, 0.38, 0.29)) * (0.8 + patchy * 0.35);
    float furrow = 0.5 + 0.5 * sin(g.y * 9.0)*(1.0-smoothstep(0.1,0.42,fwidth(g.y)));
    crop *= 0.82 + 0.3 * furrow;
    fieldHeight += furrow * 0.05;
  } else {
    // Mustard in flower over its green stems.
    crop = mix(fromSrgb(vec3(0.42, 0.5, 0.18)), fromSrgb(vec3(0.72, 0.63, 0.32)), 0.4 + patchy * 0.35);
  }
  crop *= 0.8 + 0.4 * detail * (1.0 - wet * 0.7);
  crop *= 0.63 + macro * 0.62;
  vec3 bundColour = fromSrgb(vec3(0.5, 0.47, 0.32)) * (0.85 + patchy * 0.3) * detail;
  vec3 plot = mix(crop, bundColour, bund);
  wet *= 1.0 - bund;
  fieldHeight += bund * 0.12;
  fieldHeight *= fields;

  vec3 c = mix(yard, plot, fields);
  float ground = fields;
  // Homesteads: a bare swept courtyard, grass and leaf litter under the trees, and the banks of
  // the pond dug to raise the plinth.
  for (int i = 0; i < ${String(HOMES)}; i++) {
    vec4 home = uHomes[i];
    float r = length(p - home.xy);
    float k = 1.0 - smoothstep(home.z * 0.85, home.z + 12.0, r);
    vec3 under = mix(
      fromSrgb(vec3(0.6, 0.53, 0.41)) * detail,
      fromSrgb(vec3(0.33, 0.37, 0.19)) * (0.8 + patchy * 0.4),
      smoothstep(home.z * 0.25, home.z * 0.55, r)
    );
    c = mix(c, under, k);
    wet *= 1.0 - k;
    fieldHeight *= 1.0 - k;
    vec4 pond = uPonds[i];
    float pr = length((p - pond.xy) * vec2(1.0, pond.w));
    float bank = 1.0 - smoothstep(pond.z, pond.z + 6.0, pr);
    c = mix(c, fromSrgb(vec3(0.32, 0.3, 0.22)) * detail, bank);
    wet *= 1.0 - bank;
  }
  // Cart and truck tracks worn across the yard.
  float worn = 1.0 - smoothstep(1.0, 2.4, abs(p.x - uYard.z * 0.55 + sin(p.y * 0.035) * 7.0));
  worn = max(worn, 1.0 - smoothstep(1.0, 2.4, abs(p.y - uYard.y - uYard.w * 0.62 + sin(p.x * 0.03) * 5.0)));
  c = mix(c, c * vec3(0.8, 0.78, 0.76), worn * (1.0 - fields) * (0.6 + 0.4 * fieldNoise(p * 0.4)));
  float shade = fieldNoise(p*0.013+3.0)*0.72 + fieldNoise(p*0.05)*0.28;
  c *= mix(vec3(0.55,0.65,0.72),vec3(1.06),smoothstep(0.24,0.59,shade));
  fieldWet = wet * ground;
  return c;
}
`;

function fieldShader(
  material: THREE.MeshStandardMaterial,
  yard: THREE.Vector4,
  homes: THREE.Vector4[],
  ponds: THREE.Vector4[],
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uYard = { value: yard };
    shader.uniforms.uHomes = { value: homes };
    shader.uniforms.uPonds = { value: ponds };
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
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.05, fieldWet);",
      )
      // Bunds and furrows stand up in the light: the painted height bends the normal.
      .replace(
        "#include <normal_fragment_maps>",
        `#include <normal_fragment_maps>
        {
          vec3 dpx = dFdx(-vViewPosition);
          vec3 dpy = dFdy(-vViewPosition);
          float dhx = dFdx(fieldHeight);
          float dhy = dFdy(fieldHeight);
          vec3 r1 = cross(dpy, normal);
          vec3 r2 = cross(normal, dpx);
          float det = dot(dpx, r1);
          vec3 grad = sign(det) * (dhx * r1 + dhy * r2);
          normal = normalize(abs(det) * normal - grad * 1.5);
          normal = mix(normal, normalize(vNormal), fieldWet * 0.85);
        }`,
      );
  };
  material.customProgramCacheKey = () => "country-fields";
}

/** A straw stack (khor) round a bamboo pole, as rice straw is kept for cattle. */
function strawStack(x: number, y: number, z: number, s: number): THREE.BufferGeometry {
  const body = new THREE.CylinderGeometry(s, s * 1.1, s * 1.5, 16, 3);
  const p = body.attributes.position;
  if (p !== undefined) {
    for (let i = 0; i < p.count; i += 1) {
      const bulge = 1 + Math.sin((p.getY(i) / (s * 1.5) + 0.5) * Math.PI) * 0.12;
      p.setX(i, p.getX(i) * bulge);
      p.setZ(i, p.getZ(i) * bulge);
    }
  }
  body.computeVertexNormals();
  body.translate(x, y + s * 0.75, z);
  const cap = new THREE.ConeGeometry(s * 1.12, s * 1.3, 16);
  cap.translate(x, y + s * 1.5 + s * 0.62, z);
  return merge([metreUV(body), metreUV(cap)]);
}

export function buildCountry(o: CountryOptions): World {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const geometries: THREE.BufferGeometry[] = [];
  const r = rng(2026);
  const time = { value: 0 };
  const near = o.keepClear + 330;

  // The village road, on an embankment above flood level, crossing the plain behind the site.
  const roadZ = (x: number): number => -(o.keepClear + 45) + Math.sin(x / 210 + 0.7) * 18;
  const ROAD = { top: 2.7, foot: 7, height: 1.3, paved: 1.6 } as const;

  // Homesteads on raised ground among the fields, each with the pond its earth came from.
  const homes: THREE.Vector4[] = [];
  const ponds: THREE.Vector4[] = [];
  for (let tries = 0; homes.length < HOMES && tries < 400; tries += 1) {
    const angle = between(r, 0, Math.PI * 2);
    const d = between(r, o.keepClear + 70, o.keepClear + 420);
    const x = Math.cos(angle) * d;
    const z = Math.sin(angle) * d;
    const radius = between(r, 24, 38);
    if (Math.abs(z - roadZ(x)) < radius + 22) continue;
    // The camera stands on the +z side; no homestead right under it.
    if (z > 0 && d < o.keepClear + 160) continue;
    if (homes.some((h) => Math.hypot(h.x - x, h.y - z) < h.z + radius + 50)) continue;
    homes.push(new THREE.Vector4(x, z, radius, 0));
    const pa = between(r, 0, Math.PI * 2);
    const pr = between(r, 9, 15);
    ponds.push(
      new THREE.Vector4(
        x + Math.cos(pa) * (radius + pr + 6),
        z + Math.sin(pa) * (radius + pr + 6),
        pr,
        between(r, 1.2, 1.7),
      ),
    );
  }
  while (homes.length < HOMES) {
    homes.push(new THREE.Vector4(1e5, 1e5, 1, 0));
    ponds.push(new THREE.Vector4(1e5, 1e5, 1, 1));
  }
  const raise = (x: number, z: number): number => {
    let y = 0;
    for (const h of homes) {
      const d = Math.hypot(x - h.x, z - h.y);
      y = Math.max(y, 1.0 * (1 - THREE.MathUtils.smoothstep(d, h.z, h.z + 16)));
    }
    return y;
  };
  const inPond = (x: number, z: number, margin: number): boolean =>
    ponds.some((p) => Math.hypot(x - p.x, (z - p.y) * p.w) < p.z + margin);
  const onRoad = (x: number, z: number, margin: number): boolean =>
    Math.abs(z - roadZ(x)) < ROAD.foot + margin;

  // Ground.
  const size = 1800;
  const segments = o.light ? 140 : 240;
  const plane = new THREE.PlaneGeometry(size, size, segments, segments);
  plane.rotateX(-Math.PI / 2);
  const gp = plane.attributes.position;
  if (gp !== undefined) {
    for (let i = 0; i < gp.count; i += 1) gp.setY(i, raise(gp.getX(i), gp.getZ(i)) - 0.02);
  }
  plane.computeVertexNormals();
  metreUV(plane);
  const yard = new THREE.Vector4(0, 0, 80, 60);
  const fieldMaterial = o.earth.clone();
  fieldShader(fieldMaterial, yard, homes, ponds);
  const ground = new THREE.Mesh(plane, fieldMaterial);
  ground.receiveShadow = true;
  group.add(ground);
  disposables.push(plane, fieldMaterial);

  // Ponds: still, silty water that mirrors the sky.
  const ripples = waterNormals();
  ripples.repeat.set(1 / 7, 1 / 7);
  const pondWater = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.05, 0.065, 0.045),
    roughness: 0.05,
    metalness: 0,
    normalMap: ripples,
    normalScale: new THREE.Vector2(0.15, 0.15),
    envMapIntensity: 1,
  });
  disposables.push(ripples, pondWater);
  const pondParts: THREE.BufferGeometry[] = [];
  ponds.forEach((p, i) => {
    if (p.x > 1e4) return;
    const shape = new THREE.Shape();
    for (let k = 0; k <= 36; k += 1) {
      const a = (k / 36) * Math.PI * 2;
      const wobble = 0.85 + fbm(Math.cos(a) * 1.4 + i, Math.sin(a) * 1.4, 3, 9 + i) * 0.3;
      const x = Math.cos(a) * p.z * wobble;
      const y = (Math.sin(a) * p.z * wobble) / p.w;
      if (k === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }
    const g = new THREE.ShapeGeometry(shape, 4);
    g.rotateX(-Math.PI / 2);
    g.translate(p.x, 0.06, p.y);
    pondParts.push(metreUV(g));
  });
  if (pondParts.length > 0) {
    const g = merge(pondParts);
    geometries.push(g);
    group.add(new THREE.Mesh(g, pondWater));
  }

  // The road embankment and its brick paving (herringbone bond, as rural roads are laid).
  const earthBank = o.earth.clone();
  earthBank.color = new THREE.Color(0.72, 0.78, 0.5);
  const paving = new THREE.MeshStandardMaterial({ color: "#9a6a52", roughness: 0.95 });
  disposables.push(earthBank, paving);
  {
    const across = [
      [-ROAD.foot, 0],
      [-ROAD.top, ROAD.height],
      [ROAD.top, ROAD.height],
      [ROAD.foot, 0],
    ] as const;
    const positions: number[] = [];
    const uvs: number[] = [];
    const paved: number[] = [];
    const pavedUv: number[] = [];
    const step = 10;
    for (let x = -size / 2; x < size / 2; x += step) {
      const z0 = roadZ(x);
      const z1 = roadZ(x + step);
      for (let k = 0; k < across.length - 1; k += 1) {
        const a = across[k];
        const b = across[k + 1];
        if (a === undefined || b === undefined) continue;
        const quad = [
          [x, a[1], z0 + a[0]],
          [x + step, a[1], z1 + a[0]],
          [x + step, b[1], z1 + b[0]],
          [x, b[1], z0 + b[0]],
        ] as const;
        for (const i of [0, 2, 1, 0, 3, 2]) {
          const v = quad[i];
          if (v === undefined) continue;
          positions.push(v[0], v[1], v[2]);
          uvs.push(v[0], v[2]);
        }
      }
      const pq = [
        [x, z0 - ROAD.paved],
        [x + step, z1 - ROAD.paved],
        [x + step, z1 + ROAD.paved],
        [x, z0 + ROAD.paved],
      ] as const;
      for (const i of [0, 2, 1, 0, 3, 2]) {
        const v = pq[i];
        if (v === undefined) continue;
        paved.push(v[0], ROAD.height + 0.02, v[1]);
        pavedUv.push(v[0], v[1]);
      }
    }
    const bankGeometry = new THREE.BufferGeometry();
    bankGeometry.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
    bankGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
    bankGeometry.computeVertexNormals();
    const pavedGeometry = new THREE.BufferGeometry();
    pavedGeometry.setAttribute("position", new THREE.Float32BufferAttribute(paved, 3));
    pavedGeometry.setAttribute("uv", new THREE.Float32BufferAttribute(pavedUv, 2));
    pavedGeometry.computeVertexNormals();
    geometries.push(bankGeometry, pavedGeometry);
    group.add(solid(new THREE.Mesh(bankGeometry, earthBank), false));
    group.add(solid(new THREE.Mesh(pavedGeometry, paving), false));
  }

  // The electric line along the road: concrete poles, a cross arm and three sagging wires.
  {
    const concrete = new THREE.MeshStandardMaterial({ color: "#a7a49c", roughness: 0.9 });
    const wire = new THREE.MeshStandardMaterial({ color: "#2a2a28", roughness: 0.6 });
    disposables.push(concrete, wire);
    const poles: THREE.BufferGeometry[] = [];
    const wires: THREE.BufferGeometry[] = [];
    const tops: THREE.Vector3[] = [];
    const span = 45;
    const reach = o.light ? 420 : 640;
    for (let x = -reach; x <= reach; x += span) {
      const z = roadZ(x) + ROAD.top + 0.6;
      const pole = new THREE.CylinderGeometry(0.09, 0.15, 9.5, 6);
      pole.translate(x, ROAD.height - 0.5 + 4.75, z);
      const arm = new THREE.BoxGeometry(0.1, 0.1, 1.8);
      arm.translate(x, ROAD.height + 8.4, z);
      poles.push(pole, arm);
      tops.push(new THREE.Vector3(x, ROAD.height + 8.5, z));
    }
    for (let k = 0; k + 1 < tops.length; k += 1) {
      const a = tops[k];
      const b = tops[k + 1];
      if (a === undefined || b === undefined) continue;
      for (const off of [-0.8, 0, 0.8]) {
        const points: THREE.Vector3[] = [];
        for (let i = 0; i <= 10; i += 1) {
          const t = i / 10;
          const v = new THREE.Vector3().lerpVectors(a, b, t);
          v.z += off;
          v.y -= Math.sin(Math.PI * t) * 0.7;
          points.push(v);
        }
        wires.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points), 10, 0.014, 3));
      }
    }
    const poleGeometry = merge(poles);
    const wireGeometry = merge(wires);
    geometries.push(poleGeometry, wireGeometry);
    group.add(solid(new THREE.Mesh(poleGeometry, concrete), !o.light));
    group.add(new THREE.Mesh(wireGeometry, wire));
  }

  // Houses and coconut palms of the homesteads.
  const BUILT = 1;
  const GROVE = 2;
  const village = buildVillage({
    seed: 71,
    keepClear: o.keepClear + 40,
    reach: o.keepClear + 520,
    light: o.light,
    groundAt: (x, z) => raise(x, z) + 0.2,
    cover: (x, z) => {
      for (const h of homes) {
        const d = Math.hypot(x - h.x, z - h.y);
        if (d < h.z * 0.75) return BUILT;
        if (d < h.z + 10) return GROVE;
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

  // Straw stacks at the edge of each courtyard.
  const strawTexture = thatch(19);
  strawTexture.repeat.set(1 / 1.4, 1 / 1.4);
  const straw = new THREE.MeshStandardMaterial({
    map: strawTexture,
    color: new THREE.Color(1.0, 0.92, 0.72),
    roughness: 1,
  });
  disposables.push(strawTexture, straw);
  const stacks: THREE.BufferGeometry[] = [];
  for (const h of homes) {
    if (h.x > 1e4) continue;
    const n = 1 + Math.floor(r() * 3);
    for (let k = 0; k < n; k += 1) {
      const a = between(r, 0, Math.PI * 2);
      const d = h.z * between(r, 0.45, 0.7);
      const x = h.x + Math.cos(a) * d;
      const z = h.y + Math.sin(a) * d;
      if (!village.clear(x, z)) continue;
      stacks.push(strawStack(x, raise(x, z) - 0.05, z, between(r, 1.1, 1.7)));
    }
  }
  if (stacks.length > 0) {
    const g = merge(stacks);
    geometries.push(g);
    group.add(solid(new THREE.Mesh(g, straw), !o.light));
  }

  // Trees: homestead groves, the planted road line, a few lone trees on the bunds, and the
  // grove line of the villages beyond.
  const nearTrees: TreeSpot[] = [];
  const farTrees: TreeSpot[] = [];
  const plant = (x: number, z: number, kind: TreeKind, s: number): void => {
    if (inPond(x, z, 2) || !village.clear(x, z)) return;
    if (kind !== "tall" && onRoad(x, z, 0)) return;
    if (Math.hypot(x, z) < o.keepClear) return;
    // Every view looks in from the +z side; trees there, near the site, would stand right in
    // front of the camera, so that foreground is left open.
    if (z > 0 && Math.hypot(x, z) < o.keepClear + 90) return;
    const spot = { x, z, y: raise(x, z), kind, size: s };
    (Math.hypot(x, z) < near ? nearTrees : farTrees).push(spot);
  };
  const pick = (weights: readonly (readonly [TreeKind, number])[]): TreeKind => {
    let k = r();
    for (const [kind, w] of weights) {
      if (k < w) return kind;
      k -= w;
    }
    return "broad";
  };
  const perHome = o.light ? 26 : 52;
  for (const h of homes) {
    if (h.x > 1e4) continue;
    for (let k = 0; k < perHome; k += 1) {
      const a = between(r, 0, Math.PI * 2);
      const d = Math.sqrt(between(r, 0.12, 1)) * (h.z + 14);
      // Banana and betel nut stand close to the houses; timber and fruit trees further out.
      const inner = d < h.z * 0.7;
      const kind = pick(
        inner
          ? [
              ["banana", 0.4],
              ["betel", 0.35],
              ["broad", 0.25],
            ]
          : [
              ["broad", 0.5],
              ["tall", 0.3],
              ["betel", 0.12],
              ["banana", 0.08],
            ],
      );
      plant(h.x + Math.cos(a) * d, h.y + Math.sin(a) * d, kind, between(r, 0.85, 1.15));
    }
  }
  const roadReach = o.light ? 520 : 760;
  for (let x = -roadReach; x <= roadReach; x += 13) {
    for (const side of [-1, 1]) {
      if (r() < 0.25) continue;
      const z = roadZ(x) + side * (ROAD.foot + between(r, 0.5, 2.5));
      plant(x + between(r, -3, 3), z, r() < 0.4 ? "tall" : "broad", between(r, 0.85, 1.15));
    }
  }
  for (let k = 0; k < (o.light ? 14 : 30); k += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = between(r, o.keepClear + 10, o.keepClear + 400);
    plant(Math.cos(a) * d, Math.sin(a) * d, r() < 0.8 ? "broad" : "tall", between(r, 0.9, 1.25));
  }
  const belt = o.light ? 110 : 220;
  for (let k = 0; k < belt; k += 1) {
    const a = (k / belt) * Math.PI * 2 + between(r, -0.01, 0.01);
    const d = between(r, o.keepClear + 470, o.keepClear + 640);
    for (let j = 0; j < 4; j += 1) {
      plant(
        Math.cos(a) * d + between(r, -16, 16),
        Math.sin(a) * d + between(r, -16, 16),
        pick([
          ["broad", 0.55],
          ["tall", 0.3],
          ["betel", 0.15],
        ]),
        between(r, 0.9, 1.3),
      );
    }
  }
  // Uneven shelter belts between the working sites and the far homesteads.
  // Keep them in the same instanced batches as the village trees.
  const margin = o.keepClear;
  for (let k = 0; k < 38; k++) {
    const a = between(r, 0, Math.PI * 2);
    const d = between(r, margin * 0.76, margin * 1.12);
    for (let j = 0; j < (o.light ? 6 : 12); j++) {
      const x = Math.cos(a) * d + between(r, -14, 14);
      const z = Math.sin(a) * d + between(r, -12, 12);
      if (onRoad(x, z, 4) || inPond(x, z, 3) || Math.hypot(x, z) < margin * 0.72) continue;
      nearTrees.push({
        x,
        z,
        y: raise(x, z),
        kind: j % 5 === 1 ? "betel" : "broad",
        size: between(r, 0.35, 1.25),
      });
    }
  }
  const nearGrove = buildGrove(nearTrees, {
    leaves: o.leaves,
    bark: o.bark,
    light: o.light,
    seed: 5,
    time,
    far: false,
  });
  const farGrove = buildGrove(farTrees, {
    leaves: o.leaves,
    bark: o.bark,
    light: o.light,
    seed: 6,
    time,
    far: true,
  });
  group.add(nearGrove.group, farGrove.group);
  disposables.push(nearGrove, farGrove);

  const flock = createFlock({ seed: 41, light: o.light, span: o.keepClear + 160 });
  group.add(flock.group);
  disposables.push(flock);

  let edge: ReturnType<typeof buildGrove> | undefined;
  let lastBoundary = "";
  return {
    group,
    setYard(centreZ, halfX, halfZ, fieldHalf) {
      yard.set(0, centreZ, halfX, halfZ);
      const key = [centreZ, halfX, halfZ, fieldHalf].join("/");
      if (key === lastBoundary) return;
      lastBoundary = key;
      if (edge) {
        group.remove(edge.group);
        edge.dispose();
      }
      const spots: TreeSpot[] = [];
      const random = rng(125);
      const xLimit = fieldHalf ?? halfX;
      const zLimit = fieldHalf ?? halfZ;
      for (let i = 0; i < 21; i++) {
        const flank = i % 2 === 0;
        const sign = i % 4 < 2 ? -1 : 1;
        if (!flank && sign === 1 && fieldHalf === undefined) continue;
        const stretch = between(random, -1, 1);
        for (let j = 0; j < (o.light ? 6 : 11); j++) {
          const gap = between(random, 4, 17);
          const x = flank ? sign * (xLimit + gap) : stretch * xLimit + between(random, -9, 9);
          const z =
            centreZ + (flank ? stretch * zLimit + between(random, -9, 9) : sign * (zLimit + gap));
          if (fieldHalf !== undefined && z > fieldHalf - 18 && x < -fieldHalf + 9) continue;
          spots.push({
            x,
            z,
            y: 0,
            kind: j === 0 ? "betel" : j % 5 === 2 ? "banana" : "broad",
            size: between(random, 0.32, 1.1),
          });
        }
      }
      if (fieldHalf !== undefined) {
        for (const [dx, dz, kind, size] of [
          [6, 8, "betel", 1.25],
          [5.7, 10, "betel", 0.88],
          [8, 11, "broad", 0.86],
          [5, 4, "banana", 1.35],
          [4, 10, "banana", 1.1],
          [2, 11, "banana", 0.92],
          [3, 13, "banana", 1.2],
          [6, 6, "banana", 0.9],
        ] as const) {
          spots.push({ x: -fieldHalf - dx, y: 0, z: fieldHalf - dz, kind, size });
        }
      }
      // Bushes and saplings beneath mature crowns avoid a bare line of trunks.
      const under = rng(809);
      for (const tree of spots.slice()) {
        if (tree.kind === "betel" || tree.size < 0.53) continue;
        for (let k = 0; k < (o.light ? 1 : 3); k++) {
          const x = tree.x + between(under, -2.5, 2.5);
          const z = tree.z + between(under, -2.8, 2.8);
          if (Math.abs(x) < xLimit + 0.9 && Math.abs(z - centreZ) < zLimit + 0.9) continue;
          if (
            fieldHalf !== undefined &&
            z > fieldHalf - 9 &&
            z < fieldHalf - 5 &&
            x > -fieldHalf - 5
          )
            continue;
          spots.push({ kind: "broad", x, z, y: -0.12, size: between(under, 0.085, 0.245) });
        }
      }
      edge = buildGrove(spots, {
        leaves: o.leaves,
        bark: o.bark,
        light: o.light,
        seed: 93,
        foreground: true,
        // The paddy's pump house and its water box stand at this corner of the field.
        avoid:
          fieldHalf === undefined
            ? []
            : [
                {
                  minX: -fieldHalf - 5,
                  maxX: -fieldHalf + 1.2,
                  minZ: fieldHalf - 9,
                  maxZ: fieldHalf - 5,
                },
              ],
        time,
        far: false,
      });
      group.add(edge.group);
    },
    update(now) {
      time.value = now;
      flock.update(now);
      ripples.offset.set(now * 0.005, now * 0.0035);
    },
    dispose() {
      edge?.dispose();
      for (const g of geometries) g.dispose();
      for (const d of disposables) d.dispose();
    },
  };
}
