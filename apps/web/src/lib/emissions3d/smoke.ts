import * as THREE from "three";
import { rng } from "../twin/random";

/**
 * Smoke drawn as soft puffs that rise, spread and drift downwind. It is a picture of a plume, not a
 * model of one: how much is drawn follows the simulated emission, how dark it is follows the
 * published particle figures for each kiln type, and nothing about where it goes is calculated.
 */

export interface PlumeOptions {
  readonly texture: THREE.Texture;
  readonly max: number;
  /** Size of a puff as it leaves, and how large it grows. */
  readonly startSize: number;
  readonly endSize: number;
  readonly life: number;
  /** Upward speed as a puff leaves, in metres a second; it slows as it cools. */
  readonly rise: number;
  /** Direction towards the sun, in world space. */
  readonly sun: THREE.Vector3;
}

export interface Plume {
  readonly mesh: THREE.Mesh;
  /** Where puffs leave from, and how far apart they may start. */
  setSources(points: readonly THREE.Vector3[], radius: number): void;
  /** Puffs a second. */
  setRate(rate: number): void;
  /** 0 white to 1 black. */
  setDarkness(darkness: number): void;
  update(delta: number, camera: THREE.Camera, frozen: boolean): void;
  dispose(): void;
}

const VERTEX = /* glsl */ `
attribute vec3 offset;
attribute vec4 puff;
varying vec2 vUv;
varying float vAlpha;
varying float vAge;
#include <fog_pars_vertex>
void main() {
  vUv = uv;
  float size = puff.x;
  float turn = puff.z;
  vAge = puff.y;
  vAlpha = puff.w;
  vec4 mvPosition = modelViewMatrix * vec4(offset, 1.0);
  vec2 corner = position.xy;
  float c = cos(turn);
  float s = sin(turn);
  mvPosition.xy += vec2(c * corner.x - s * corner.y, s * corner.x + c * corner.y) * size;
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`;

const FRAGMENT = /* glsl */ `
uniform sampler2D map;
uniform vec3 uDark;
uniform vec3 uLight;
uniform vec3 uSun;
uniform float uDarkness;
varying vec2 vUv;
varying float vAlpha;
varying float vAge;
#include <fog_pars_fragment>
void main() {
  vec2 eddy = vec2(sin(17.0*vUv.y+vAge*7.0),cos(15.0*vUv.x-vAge*6.0));
  float a = texture2D(map, vUv + 0.028 * eddy).a;
  float wisp = texture2D(map, 0.15 + 0.7*fract(vUv*2.6+vAge*0.35)).a;
  a *= 0.56 + wisp * 0.8;
  if (a < 0.01) discard;
  // A rough normal from the puff's round shape, so the sun side of the plume is brighter.
  vec3 n = normalize(vec3((vUv - 0.5) * 2.0, 0.7));
  float lit = 0.46 + 0.58 * max(dot(n, uSun), 0.0) + 0.32*wisp;
  // Fresh smoke is densest; it thins and pales as it spreads.
  vec3 body = mix(uLight, uDark, pow(uDarkness, 0.7) * (1.0 - vAge * 0.5));
  gl_FragColor = vec4(body * lit, a * vAlpha);
  #include <fog_fragment>
}
`;

interface Puff {
  readonly position: THREE.Vector3;
  readonly velocity: THREE.Vector3;
  age: number;
  life: number;
  turn: number;
  spin: number;
  grow: number;
}

/** A light breeze across the view. Its direction and speed are drawn, not measured. */
export const WIND = new THREE.Vector3(0.92, 0, -0.38).normalize().multiplyScalar(2.6);

export function createPlume(o: PlumeOptions): Plume {
  const random = rng(17);
  const quad = new THREE.PlaneGeometry(1, 1);
  const geometry = new THREE.InstancedBufferGeometry();
  geometry.index = quad.index;
  const position = quad.attributes.position;
  const uv = quad.attributes.uv;
  if (position !== undefined) geometry.setAttribute("position", position);
  if (uv !== undefined) geometry.setAttribute("uv", uv);
  const offsets = new Float32Array(o.max * 3);
  const puffs = new Float32Array(o.max * 4);
  const offsetAttribute = new THREE.InstancedBufferAttribute(offsets, 3);
  const puffAttribute = new THREE.InstancedBufferAttribute(puffs, 4);
  offsetAttribute.setUsage(THREE.DynamicDrawUsage);
  puffAttribute.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute("offset", offsetAttribute);
  geometry.setAttribute("puff", puffAttribute);
  geometry.instanceCount = 0;

  // Merging copies every uniform value, textures included, so the shared texture is set after.
  const uniforms = THREE.UniformsUtils.merge([
    THREE.UniformsLib.fog,
    {
      uDark: { value: new THREE.Color(0.03, 0.028, 0.026) },
      uLight: { value: new THREE.Color(0.76, 0.76, 0.74) },
      uSun: { value: new THREE.Vector3(0, 1, 0) },
      uDarkness: { value: 0.5 },
    },
  ]);
  uniforms.map = { value: o.texture };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: VERTEX,
    fragmentShader: FRAGMENT,
    transparent: true,
    depthWrite: false,
    fog: true,
  });
  const mesh = new THREE.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.renderOrder = 2;

  let sources: readonly THREE.Vector3[] = [];
  let spread = 0.5;
  let rate = 0;
  let owed = 0;
  const alive: Puff[] = [];
  const order: number[] = [];
  const depth: number[] = [];
  const view = new THREE.Vector3();
  const sunWorld = o.sun.clone().normalize();

  const emit = (): void => {
    if (sources.length === 0 || alive.length >= o.max) return;
    const from = sources[Math.floor(random() * sources.length)] ?? sources[0];
    if (from === undefined) return;
    const a = random() * Math.PI * 2;
    const d = Math.sqrt(random()) * spread;
    alive.push({
      position: new THREE.Vector3(from.x + Math.cos(a) * d, from.y, from.z + Math.sin(a) * d),
      velocity: new THREE.Vector3(
        (random() - 0.5) * 0.75,
        o.rise * (0.8 + random() * 0.4),
        (random() - 0.5) * 0.4,
      ),
      age: 0,
      life: o.life * (0.75 + random() * 0.5),
      turn: random() * Math.PI * 2,
      spin: (random() - 0.5) * 0.3,
      grow: 0.8 + random() * 0.5,
    });
  };

  return {
    mesh,
    setSources(points, radius) {
      sources = points;
      spread = radius;
      alive.length = 0;
      owed = 0;
    },
    setRate(next) {
      if (next !== rate) {
        alive.length = 0;
        owed = 0;
      }
      rate = Math.max(0, next);
    },
    setDarkness(darkness) {
      const u = material.uniforms.uDarkness;
      if (u !== undefined) u.value = darkness;
    },
    update(delta, camera, frozen) {
      const step = frozen ? 0 : delta;
      // Seed a steady column analytically, using the same drag as the live particles.
      if (alive.length === 0 && rate > 0) {
        const count = Math.min(o.max, Math.ceil(rate * o.life));
        for (let k = 0; k < count; k += 1) emit();
        alive.forEach((p, i) => {
          const t = ((i + 0.35) / count) * p.life;
          p.age = t;
          const drag = Math.exp(-0.35 * t);
          const rise = Math.exp(-0.25 * t);
          p.position.addScaledVector(WIND, t);
          p.position.x += ((p.velocity.x - WIND.x) * (1 - drag)) / 0.35;
          p.position.z += ((p.velocity.z - WIND.z) * (1 - drag)) / 0.35;
          p.position.y += (p.velocity.y * (1 - rise)) / 0.25 + o.rise * 0.18 * Math.max(0, t - 7);
          p.velocity.x = WIND.x + (p.velocity.x - WIND.x) * drag;
          p.velocity.z = WIND.z + (p.velocity.z - WIND.z) * drag;
          p.velocity.y *= rise;
        });
      }
      owed += rate * step;
      while (owed >= 1) {
        emit();
        owed -= 1;
      }
      for (let i = alive.length - 1; i >= 0; i -= 1) {
        const p = alive[i];
        if (p === undefined) continue;
        p.age += step;
        if (p.age >= p.life) {
          alive.splice(i, 1);
          continue;
        }
        // Buoyant at first, then carried by the wind as it cools.
        const k = Math.exp(-step * 0.35);
        p.velocity.x = p.velocity.x * k + WIND.x * (1 - k);
        p.velocity.z = p.velocity.z * k + WIND.z * (1 - k);
        p.velocity.y = Math.max(o.rise * 0.18, p.velocity.y * Math.exp(-step * 0.25));
        p.position.addScaledVector(p.velocity, step);
        p.turn += p.spin * step;
      }
      // Far puffs first, so nearer ones blend over them.
      order.length = 0;
      depth.length = 0;
      alive.forEach((p, i) => {
        view.copy(p.position).applyMatrix4(camera.matrixWorldInverse);
        order.push(i);
        depth[i] = view.z;
      });
      order.sort((a, b) => (depth[a] ?? 0) - (depth[b] ?? 0));
      order.forEach((index, slot) => {
        const p = alive[index];
        if (p === undefined) return;
        const t = p.age / p.life;
        const size = (o.startSize + (o.endSize - o.startSize) * Math.pow(t, 0.83)) * p.grow;
        const fade = Math.min(1, t * 48) * Math.pow(1 - t, 1.6);
        offsets[slot * 3] = p.position.x;
        offsets[slot * 3 + 1] = p.position.y;
        offsets[slot * 3 + 2] = p.position.z;
        puffs[slot * 4] = size;
        puffs[slot * 4 + 1] = t;
        puffs[slot * 4 + 2] = p.turn;
        puffs[slot * 4 + 3] = fade * (o.max > 200 ? 0.19 : 0.32);
      });
      geometry.instanceCount = alive.length;
      offsetAttribute.needsUpdate = true;
      puffAttribute.needsUpdate = true;
      const sun = material.uniforms.uSun;
      if (sun !== undefined) {
        (sun.value as THREE.Vector3).copy(sunWorld).transformDirection(camera.matrixWorldInverse);
      }
    },
    dispose() {
      geometry.dispose();
      quad.dispose();
      material.dispose();
    },
  };
}
