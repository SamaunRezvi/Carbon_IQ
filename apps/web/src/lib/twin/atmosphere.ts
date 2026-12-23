import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { between, rng } from "./random";

/** Uniforms shared by every material that takes cloud shadows and wind. */
export interface Weather {
  readonly uTime: { value: number };
  /** 1 with drifting cloud shadows, 0 without (evidence view). */
  readonly uCloud: { value: number };
  /** Sun direction in view space, for light passing through leaves. */
  readonly uSunView: { value: THREE.Vector3 };
}

const CLOUD_GLSL = /* glsl */ `
uniform float uTime;
uniform float uCloud;
varying vec3 vCloudPos;
float cloudHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloudNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(cloudHash(i), cloudHash(i + vec2(1.0, 0.0)), f.x),
             mix(cloudHash(i + vec2(0.0, 1.0)), cloudHash(i + vec2(1.0, 1.0)), f.x), f.y);
}
// Broken cumulus shadows drifting at about five metres a second.
float cloudShade(vec3 w) {
  vec2 p = w.xz * 0.011 + vec2(uTime * 0.05, uTime * 0.018);
  float n = cloudNoise(p) * 0.55 + cloudNoise(p * 2.7 + 3.1) * 0.3 + cloudNoise(p * 6.1 + 7.3) * 0.15;
  return mix(1.0, 0.64, smoothstep(0.52, 0.68, n) * uCloud);
}
`;

/**
 * Adds drifting cloud shadows to a standard material's shader. Call from onBeforeCompile,
 * after any other edits to the same shader.
 */
export function addClouds(
  shader: THREE.WebGLProgramParametersWithUniforms,
  weather: Weather,
): void {
  shader.uniforms.uTime = weather.uTime;
  shader.uniforms.uCloud = weather.uCloud;
  shader.vertexShader = `varying vec3 vCloudPos;\n${shader.vertexShader}`.replace(
    "#include <fog_vertex>",
    `#include <fog_vertex>
    vec4 cloudWorld = vec4(transformed, 1.0);
    #ifdef USE_INSTANCING
      cloudWorld = instanceMatrix * cloudWorld;
    #endif
    vCloudPos = (modelMatrix * cloudWorld).xyz;`,
  );
  shader.fragmentShader = `${CLOUD_GLSL}\n${shader.fragmentShader}`.replace(
    "#include <opaque_fragment>",
    "outgoingLight *= cloudShade(vCloudPos);\n#include <opaque_fragment>",
  );
}

/** Sunlight passing through thin leaves when the viewer looks towards the sun. */
export function addTranslucency(
  shader: THREE.WebGLProgramParametersWithUniforms,
  weather: Weather,
): void {
  shader.uniforms.uSunView = weather.uSunView;
  shader.fragmentShader = `uniform vec3 uSunView;\n${shader.fragmentShader}`.replace(
    "#include <opaque_fragment>",
    `float backLit = pow(max(dot(normalize(vViewPosition), -uSunView), 0.0), 3.0);
    outgoingLight += diffuseColor.rgb * vec3(1.0, 0.93, 0.72) * backLit * 1.15;
    #include <opaque_fragment>`,
  );
}

// A gentle film grade in linear light: richer colour, cooler shade, warmer sun, a soft vignette
// and fine grain so the sky does not band.
const GradeShader = {
  uniforms: { tDiffuse: { value: null }, uTime: { value: 0 } },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    varying vec2 vUv;
    void main() {
      vec4 c = texture2D(tDiffuse, vUv);
      vec3 col = c.rgb;
      float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
      col = mix(vec3(l), col, 1.1);
      col *= mix(vec3(0.95, 0.99, 1.05), vec3(1.05, 1.0, 0.93), smoothstep(0.0, 1.2, l));
      vec2 d = vUv - 0.5;
      col *= 1.0 - dot(d, d) * 0.6;
      float grain = fract(sin(dot(vUv * 1000.0 + uTime, vec2(12.9898, 78.233))) * 43758.5453) - 0.5;
      col += grain * 0.012 * (0.3 + l);
      gl_FragColor = vec4(col, c.a);
    }`,
};

export interface Post {
  render(time: number): void;
  setSize(width: number, height: number): void;
  dispose(): void;
}

/** Render, glow on the brightest light, grade, then tone map. Multisampled for smooth edges. */
export function createPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  light: boolean,
): Post {
  const target = new THREE.WebGLRenderTarget(1, 1, {
    type: THREE.HalfFloatType,
    samples: 4,
  });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = light ? null : new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.55, 1.0);
  if (bloom !== null) composer.addPass(bloom);
  const grade = new ShaderPass(GradeShader);
  composer.addPass(grade);
  composer.addPass(new OutputPass());
  return {
    render(time) {
      const t = grade.uniforms.uTime;
      if (t !== undefined) t.value = time % 100;
      composer.render();
    },
    setSize(width, height) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
    },
    dispose() {
      bloom?.dispose();
      grade.dispose();
      composer.dispose();
      target.dispose();
    },
  };
}

/**
 * The evidence view's pass: the scene multisampled for smooth edges, with no glow or grading, so
 * every stem keeps the colour of its height. The caller turns tone mapping off while it is used.
 */
export function createPlainPost(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
): Post {
  const target = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
  const composer = new EffectComposer(renderer, target);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new OutputPass());
  return {
    render() {
      composer.render();
    },
    setSize(width, height) {
      composer.setPixelRatio(renderer.getPixelRatio());
      composer.setSize(width, height);
    },
    dispose() {
      composer.dispose();
      target.dispose();
    },
  };
}

export interface Life {
  readonly group: THREE.Group;
  update(time: number, delta: number): void;
  dispose(): void;
}

interface LifeOptions {
  readonly seed: number;
  /** Radius of the plot rope. */
  readonly ring: number;
  readonly tallest: number;
  /** Crown points of the plot's trees, where leaves fall from. */
  readonly crowns: readonly THREE.Vector3[];
  readonly groundAt: (x: number, z: number) => number;
  readonly water: () => number;
  readonly leafTexture: THREE.Texture;
  readonly light: boolean;
}

/** Drawn life: egrets flying over the stand, leaves falling and dust drifting in the sun. */
export function createLife(o: LifeOptions): Life {
  const group = new THREE.Group();
  const r = rng(o.seed);
  const disposables: { dispose(): void }[] = [];

  // Egrets: white body, folded neck, trailing legs and two flapping wings.
  const white = new THREE.MeshStandardMaterial({ color: "#f4f2ea", roughness: 0.75 });
  const dark = new THREE.MeshStandardMaterial({ color: "#2b2a24", roughness: 0.9 });
  const beak = new THREE.MeshStandardMaterial({ color: "#d9b23a", roughness: 0.6 });
  const bodyGeometry = new THREE.SphereGeometry(1, 12, 8);
  bodyGeometry.scale(0.42, 0.11, 0.11);
  const neckGeometry = new THREE.SphereGeometry(1, 10, 6);
  neckGeometry.scale(0.13, 0.08, 0.075);
  const beakGeometry = new THREE.ConeGeometry(0.018, 0.16, 6);
  beakGeometry.rotateZ(-Math.PI / 2);
  const legGeometry = new THREE.CylinderGeometry(0.008, 0.006, 0.42, 4);
  legGeometry.rotateZ(Math.PI / 2);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.1, 0.25, 0.05, 0.6, -0.12, 0.78);
  wingShape.lineTo(-0.26, 0.7);
  wingShape.bezierCurveTo(-0.22, 0.4, -0.25, 0.15, -0.28, 0);
  wingShape.lineTo(0, 0);
  const wingGeometry = new THREE.ShapeGeometry(wingShape, 8);
  wingGeometry.rotateX(-Math.PI / 2);
  disposables.push(
    white,
    dark,
    beak,
    bodyGeometry,
    neckGeometry,
    beakGeometry,
    legGeometry,
    wingGeometry,
  );
  const wingMaterial = white.clone();
  wingMaterial.side = THREE.DoubleSide;
  disposables.push(wingMaterial);

  interface Bird {
    readonly root: THREE.Group;
    readonly left: THREE.Mesh;
    readonly right: THREE.Mesh;
    readonly radius: number;
    readonly height: number;
    readonly speed: number;
    readonly phase: number;
    readonly flap: number;
    readonly centre: THREE.Vector2;
  }
  const birds: Bird[] = [];
  const flockSize = o.light ? 4 : 7;
  const centre = new THREE.Vector2(between(r, -15, 15), between(r, -15, 15));
  for (let i = 0; i < flockSize; i += 1) {
    const root = new THREE.Group();
    const body = new THREE.Mesh(bodyGeometry, white);
    const neck = new THREE.Mesh(neckGeometry, white);
    neck.position.set(0.42, 0.03, 0);
    const bill = new THREE.Mesh(beakGeometry, beak);
    bill.position.set(0.6, 0.04, 0);
    const legs = new THREE.Mesh(legGeometry, dark);
    legs.position.set(-0.55, -0.01, 0);
    const left = new THREE.Mesh(wingGeometry, wingMaterial);
    const right = new THREE.Mesh(wingGeometry, wingMaterial);
    left.position.set(0.05, 0.03, 0.05);
    right.position.set(0.05, 0.03, -0.05);
    // The wing shape spans towards -z; mirror it for the left side.
    left.scale.z = -1;
    root.add(body, neck, bill, legs, left, right);
    for (const m of [body, neck, left, right]) m.castShadow = true;
    // Great egrets have a wingspan near 1.5 m; the model is drawn at that size.
    root.scale.setScalar(1.05);
    group.add(root);
    birds.push({
      root,
      left,
      right,
      radius: between(r, 26, 48),
      height: o.tallest + between(r, 9, 22),
      speed: between(r, 7, 9.5),
      phase: (i / flockSize) * 0.9 + between(r, -0.08, 0.08),
      flap: between(r, 2.2, 2.8),
      centre: centre.clone().add(new THREE.Vector2(between(r, -4, 4), between(r, -4, 4))),
    });
  }

  // Falling leaves from the crowns of the measured trees.
  const leafCount = o.crowns.length === 0 ? 0 : o.light ? 18 : 40;
  const leafGeometry = new THREE.PlaneGeometry(0.09, 0.09);
  const leafMaterial = new THREE.MeshStandardMaterial({
    map: o.leafTexture,
    alphaTest: 0.5,
    side: THREE.DoubleSide,
    roughness: 0.8,
    color: "#c9b27a",
  });
  const leaves = new THREE.InstancedMesh(leafGeometry, leafMaterial, Math.max(leafCount, 1));
  leaves.count = leafCount;
  leaves.castShadow = true;
  group.add(leaves);
  disposables.push(leafGeometry, leafMaterial);
  interface Falling {
    readonly at: THREE.Vector3;
    readonly spin: THREE.Vector3;
    readonly rot: THREE.Euler;
    fall: number;
    rest: number;
  }
  const spawn = (f: Falling): void => {
    const crown = o.crowns[Math.floor(r() * o.crowns.length)] ?? new THREE.Vector3();
    f.at.set(
      crown.x + between(r, -1.5, 1.5),
      crown.y * between(r, 0.7, 1),
      crown.z + between(r, -1.5, 1.5),
    );
    f.fall = between(r, 0.35, 0.75);
    f.rest = between(r, 0, 6);
  };
  const falling: Falling[] = [];
  for (let i = 0; i < leafCount; i += 1) {
    const f: Falling = {
      at: new THREE.Vector3(),
      spin: new THREE.Vector3(between(r, 1, 3), between(r, 0.5, 2), between(r, 1, 3)),
      rot: new THREE.Euler(between(r, 0, 6), between(r, 0, 6), between(r, 0, 6)),
      fall: 0.5,
      rest: 0,
    };
    spawn(f);
    // Start part way down so the first seconds already show leaves in the air.
    f.at.y *= between(r, 0.2, 1);
    falling.push(f);
  }

  // Dust and pollen in the sunlight around the plot.
  const moteCount = o.light ? 120 : 260;
  const motePositions = new Float32Array(moteCount * 3);
  const moteSeeds = new Float32Array(moteCount);
  for (let i = 0; i < moteCount; i += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = Math.sqrt(r()) * (o.ring + 10);
    motePositions[i * 3] = Math.cos(a) * d;
    motePositions[i * 3 + 1] = between(r, 0.4, Math.max(o.tallest * 0.8, 4));
    motePositions[i * 3 + 2] = Math.sin(a) * d;
    moteSeeds[i] = r() * 100;
  }
  const moteGeometry = new THREE.BufferGeometry();
  moteGeometry.setAttribute("position", new THREE.BufferAttribute(motePositions, 3));
  const moteMaterial = new THREE.PointsMaterial({
    color: "#fff6dc",
    size: 0.035,
    transparent: true,
    opacity: 0.55,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const motes = new THREE.Points(moteGeometry, moteMaterial);
  group.add(motes);
  disposables.push(moteGeometry, moteMaterial);

  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const one = new THREE.Vector3(1, 1, 1);
  const base = motePositions.slice();

  return {
    group,
    update(time, delta) {
      for (const b of birds) {
        const angle = b.phase + (time * b.speed) / b.radius;
        const x = b.centre.x + Math.cos(angle) * b.radius;
        const z = b.centre.y + Math.sin(angle) * b.radius;
        const y = b.height + Math.sin(time * 0.3 + b.phase * 7) * 1.5;
        b.root.position.set(x, y, z);
        // Heading along the circle, banked a little into the turn.
        b.root.rotation.set(0.18, -angle - Math.PI / 2, 0, "YXZ");
        // Flap in bursts, then glide with wings held level.
        const burst = Math.sin(time * 0.45 + b.phase * 11) > -0.2 ? 1 : 0.12;
        const beat = Math.sin(time * Math.PI * 2 * b.flap + b.phase * 5) * 0.55 * burst + 0.08;
        b.left.rotation.x = -beat;
        b.right.rotation.x = beat;
      }
      for (let i = 0; i < falling.length; i += 1) {
        const f = falling[i];
        if (f === undefined) continue;
        const floor = Math.max(o.groundAt(f.at.x, f.at.z), o.water()) + 0.01;
        if (f.at.y <= floor) {
          f.rest -= delta;
          if (f.rest <= 0) spawn(f);
        } else {
          f.at.y -= f.fall * delta;
          f.at.x += Math.sin(time * 0.8 + i) * 0.35 * delta + 0.12 * delta;
          f.at.z += Math.cos(time * 0.6 + i * 1.7) * 0.3 * delta;
          f.rot.x += f.spin.x * delta;
          f.rot.y += f.spin.y * delta;
          f.rot.z += f.spin.z * delta;
        }
        q.setFromEuler(f.rot);
        m.compose(f.at, q, one);
        leaves.setMatrixAt(i, m);
      }
      leaves.instanceMatrix.needsUpdate = true;
      const pos = moteGeometry.getAttribute("position");
      for (let i = 0; i < moteCount; i += 1) {
        const s = moteSeeds[i] ?? 0;
        pos.setXYZ(
          i,
          (base[i * 3] ?? 0) + Math.sin(time * 0.13 + s) * 0.8,
          (base[i * 3 + 1] ?? 0) + Math.sin(time * 0.21 + s * 1.3) * 0.5,
          (base[i * 3 + 2] ?? 0) + Math.cos(time * 0.11 + s * 0.7) * 0.8,
        );
      }
      pos.needsUpdate = true;
    },
    dispose() {
      for (const d of disposables) d.dispose();
      leaves.dispose();
    },
  };
}
