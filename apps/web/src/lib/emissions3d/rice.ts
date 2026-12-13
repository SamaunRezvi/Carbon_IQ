import * as THREE from "three";
import { between, rng } from "../twin/random";

/**
 * Rice plants. Near the camera each hill is drawn leaf by leaf; further off the crop is a canopy
 * surface with a painted leaf texture, as a rice field reads from a distance. Plant height,
 * leaf count and colour are drawn and change with the day of the season.
 */

/** Spacing of hills along and across the rows, in metres, drawn. */
export const HILL_STEP = { along: 0.2, across: 0.25 } as const;

/**
 * One hill of rice at a height of 1 m: a fan of narrow leaves rising from a tight base, the outer
 * ones arching over. Vertex colours darken towards the base, where the leaves shade each other.
 */
export function hillGeometry(seed: number, leaves: number): THREE.BufferGeometry {
  const r = rng(seed);
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const segments = 3;
  for (let i = 0; i < leaves; i += 1) {
    const a = (i / leaves) * Math.PI * 2 + between(r, -0.3, 0.3);
    const lean = between(r, 0.08, 0.6);
    const length = between(r, 0.72, 1.05);
    const bend = between(r, 0.08, 0.32) * (0.4 + lean);
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const base = out.clone().multiplyScalar(between(r, 0.004, 0.025));
    const shade = between(r, 0.86, 1.06);
    const start = positions.length / 3;
    for (let k = 0; k <= segments; k += 1) {
      const s = k / segments;
      const reach = length * (Math.sin(lean) * s + bend * s * s);
      const rise = length * (Math.cos(lean) * s - bend * 0.7 * s * s);
      const centre = base.clone().addScaledVector(out, reach).setY(rise);
      const half = 0.007 * (1 - s * 0.85);
      const left = centre.clone().addScaledVector(side, half);
      const right = centre.clone().addScaledVector(side, -half);
      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      const c = (0.5 + 0.5 * s) * shade;
      colours.push(c, c, c, c, c, c);
    }
    for (let k = 0; k < segments; k += 1) {
      const v = start + k * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Three drooping heads of grain at the top of a 1 m hill. */
export function headGeometry(seed: number): THREE.BufferGeometry {
  const r = rng(seed);
  const positions: number[] = [];
  const index: number[] = [];
  const segments = 5;
  for (let i = 0; i < 3; i += 1) {
    const a = between(r, 0, Math.PI * 2);
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const top = between(r, 0.88, 0.98);
    const start = positions.length / 3;
    for (let k = 0; k <= segments; k += 1) {
      const s = k / segments;
      // Up from the last leaf, then arching over under the weight of the grain.
      const centre = out
        .clone()
        .multiplyScalar(0.02 + s * 0.16)
        .setY(top + Math.sin(s * Math.PI * 0.8) * 0.08 - s * s * 0.16);
      const half = 0.012 * Math.sin(Math.PI * (0.15 + s * 0.85));
      const left = centre.clone().addScaledVector(side, half);
      const right = centre.clone().addScaledVector(side, -half);
      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    }
    for (let k = 0; k < segments; k += 1) {
      const v = start + k * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Leaves stir in the breeze: the higher a point on the plant, the further it moves. */
export function addSway(material: THREE.Material, time: { value: number }): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 hillAt = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #else
        vec3 hillAt = vec3(0.0);
      #endif
      float lift = transformed.y * transformed.y;
      float gust = 0.5 * sin(uTime * 1.6 + hillAt.x * 0.35 + hillAt.z * 0.2)
        + 0.5 * sin(uTime * 0.7 + hillAt.x * 0.09 - hillAt.z * 0.05);
      transformed.x += lift * (0.04 + 0.05 * gust);
      transformed.z += lift * 0.025 * gust;`,
    );
  };
  material.customProgramCacheKey = () => "rice-sway";
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  return [c, ctx];
}

/** Metres covered by one tile of the canopy texture. */
export const CANOPY_TILE = 1.6;

/**
 * The crop seen from above: thousands of leaf strokes. Each stroke's alpha is a random rank, so
 * the canopy can be drawn sparse (seedlings) or closed (a grown crop) from one texture.
 */
export function canopyTexture(seed: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = canvas(size, size);
  const r = rng(seed);
  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = "round";
  // Rows run across the tile, so the crop shows its planting lines from above.
  const rows = Math.round(CANOPY_TILE / HILL_STEP.across);
  for (let k = 0; k < 5200; k += 1) {
    const row = Math.floor(r() * rows);
    const y = ((row + 0.5) / rows) * size + between(r, -14, 14);
    const x = r() * size;
    const a = between(r, 0, Math.PI * 2);
    const len = between(r, 8, 26);
    const v = Math.round(between(r, 150, 255));
    const rank = between(r, 0.25, 1);
    ctx.strokeStyle = `rgba(${String(v)},${String(v)},${String(v)},${String(rank)})`;
    ctx.lineWidth = between(r, 2, 3.6);
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y + dy);
        ctx.lineTo(x + dx + Math.cos(a) * len, y + dy + Math.sin(a) * len);
        ctx.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(1 / CANOPY_TILE, 1 / CANOPY_TILE);
  return t;
}

/** The crop's edge seen from the side: stems and leaves, darker low down. */
export function stemTexture(seed: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const [c, ctx] = canvas(w, h);
  const r = rng(seed);
  ctx.clearRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) {
    const x = r() * w;
    const lean = between(r, -10, 10);
    const top = between(r, 0, h * 0.35);
    const g = ctx.createLinearGradient(0, h, 0, top);
    const v = Math.round(between(r, 170, 255));
    g.addColorStop(
      0,
      `rgba(${String(Math.round(v * 0.45))},${String(Math.round(v * 0.45))},${String(Math.round(v * 0.45))},1)`,
    );
    g.addColorStop(1, `rgba(${String(v)},${String(v)},${String(v)},${String(between(r, 0.5, 1))})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = between(r, 1.5, 3);
    for (const dx of [-w, 0, w]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, h);
      ctx.quadraticCurveTo(x + dx + lean * 0.3, h * 0.5, x + dx + lean, top);
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/**
 * Leaves shown by rank against the canopy's cover: a stroke shows when its rank is above
 * 1 - cover. Far away the texture's small mipmaps soften the ranks, so the bar is lowered with
 * distance and a distant crop stays closed instead of thinning out.
 */
export function addCover(material: THREE.Material): void {
  material.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `attribute float cover;\nvarying float vCover;\nvarying float vFar;\n${shader.vertexShader}`.replace(
        "#include <fog_vertex>",
        "#include <fog_vertex>\nvCover = cover;\nvFar = -mvPosition.z;",
      );
    shader.fragmentShader =
      `varying float vCover;\nvarying float vFar;\n${shader.fragmentShader}`.replace(
        "#include <alphatest_fragment>",
        `float bar = (1.0 - vCover) * clamp(1.0 - vFar / 220.0, 0.15, 1.0);
      if (diffuseColor.a < max(bar, 0.04)) discard;
      diffuseColor.a = 1.0;`,
      );
  };
  material.customProgramCacheKey = () => "rice-cover";
}

/** A ring on the water where a bubble breaks the surface, white on clear, drawn added to light. */
export function ringTexture(): THREE.CanvasTexture {
  const size = 64;
  const [c, ctx] = canvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.55, "rgba(255,255,255,0.9)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
