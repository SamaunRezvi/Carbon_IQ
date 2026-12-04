import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { Water } from "three/examples/jsm/objects/Water.js";
import { fbm } from "./noise";
import { between, hashString, rng } from "./random";
import { formOf } from "./species";
import { bark, fallenLeaf, leaves, mud, pole, waterNormals } from "./textures";
import { buildTree } from "./tree";

export interface TwinTree {
  readonly species: string;
  readonly dbh: number;
  readonly height: number;
}

export type View = "overview" | "inside";

export interface TwinOptions {
  readonly plotId: string;
  readonly trees: readonly TwinTree[];
  readonly saplings: readonly TwinTree[];
  /** Trees measured in other subplots of the same site, drawn around the plot for context. */
  readonly context: readonly TwinTree[];
  readonly position: string | null;
  readonly onHover: (text: string | null) => void;
  readonly reducedMotion: boolean;
  /** Lighter settings for phones and small laptops. */
  readonly light: boolean;
}

export interface Twin {
  setContext(show: boolean): void;
  view(name: View): void;
  dispose(): void;
}

const SPACING = 3.2;

/** Gentle mud surface with a tidal creek on the seaward side. Shared by everything that sits on it. */
export function groundAt(x: number, z: number): number {
  const rolling = (fbm(x * 0.035 + 10, z * 0.035 + 10, 4, 1) - 0.5) * 0.9;
  const ripple = (fbm(x * 0.25, z * 0.25, 2, 4) - 0.5) * 0.12;
  const creekLine = 42 + Math.sin(x * 0.06) * 7;
  const creek = -1.4 * Math.exp(-Math.pow((z - creekLine) / 6, 2));
  const seaward = -Math.max(0, z - 20) * 0.012;
  return rolling + ripple + creek + seaward;
}

/** Water height by tidal position. The survey does not record the tide: these are illustrative. */
function waterLevel(position: string | null): number {
  if (position === "Seaside") return 0.02;
  if (position === "Middle") return -0.18;
  return -0.35;
}

function spiral(index: number, r: () => number): [number, number] {
  const radius = SPACING * Math.sqrt(index + 0.6) + between(r, -0.5, 0.5);
  const angle = index * 2.399963 + between(r, -0.2, 0.2);
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

function wedge(): THREE.BufferGeometry {
  // A thin triangular fin: base along +x on the mud, tip up the stem.
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.lineTo(1, 0);
  shape.quadraticCurveTo(0.15, 0.15, 0, 1);
  shape.lineTo(0, 0);
  const g = new THREE.ExtrudeGeometry(shape, { depth: 1, bevelEnabled: false, curveSegments: 6 });
  g.translate(0, 0, -0.5);
  return g;
}

/** Mud and silt stain the lower stem up to the usual high-water mark. */
function stainWood(geometry: THREE.BufferGeometry, mark: number): void {
  const pos = geometry.getAttribute("position");
  const colours = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i += 1) {
    const y = pos.getY(i);
    const mudLine = THREE.MathUtils.smoothstep(y, 0.05, 0.35);
    const silt = THREE.MathUtils.smoothstep(y, mark - 0.2, mark + 0.25);
    const shade = 0.42 + mudLine * 0.33 + silt * 0.25;
    colours[i * 3] = shade * (1.02 - (1 - silt) * 0.05);
    colours[i * 3 + 1] = shade;
    colours[i * 3 + 2] = shade * (0.95 - (1 - mudLine) * 0.1);
  }
  geometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
}

interface Placed {
  readonly tree: TwinTree;
  readonly at: THREE.Vector3;
  readonly seed: number;
  readonly detail: "full" | "low";
  readonly group: "focus" | "context" | "sapling";
  readonly label: string;
}

export function createTwin(host: HTMLElement, options: TwinOptions): Twin {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, options.light ? 1.25 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.6;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("tabindex", "0");

  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog("#c4ccc6", 60, 280);

  // A humid morning sky with broken cloud, as is common on the coast outside the monsoon.
  const sun = new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(52),
    THREE.MathUtils.degToRad(140),
  );
  const skySettings: Record<string, unknown> = {
    turbidity: 9,
    rayleigh: 2,
    mieCoefficient: 0.007,
    mieDirectionalG: 0.82,
    cloudCoverage: 0.45,
    cloudDensity: 0.55,
    cloudElevation: 0.55,
    sunPosition: sun,
  };
  const makeSky = (): Sky => {
    const s = new Sky();
    s.scale.setScalar(1000);
    for (const [name, value] of Object.entries(skySettings)) {
      const u = s.material.uniforms[name];
      if (u !== undefined) u.value = value;
    }
    return s;
  };
  const sky = makeSky();
  scene.add(sky);
  const skyCopy = makeSky();
  const skyScene = new THREE.Scene();
  skyScene.add(skyCopy);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromScene(skyScene).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.4;

  scene.add(new THREE.HemisphereLight("#e3e6d8", "#3b3124", 0.3));
  const light = new THREE.DirectionalLight("#ffe6c4", 2.6);
  light.position.copy(sun).multiplyScalar(90);
  light.castShadow = true;
  const shadowSize = options.light ? 1024 : 2048;
  light.shadow.mapSize.set(shadowSize, shadowSize);
  light.shadow.camera.left = -42;
  light.shadow.camera.right = 42;
  light.shadow.camera.top = 42;
  light.shadow.camera.bottom = -42;
  light.shadow.camera.far = 240;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.04;
  light.shadow.radius = 3;
  scene.add(light);

  const water = waterLevel(options.position);
  const layout = rng(hashString(options.plotId));
  const lift = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, groundAt(x, z), z);

  // Where everything stands. Positions inside the plot are drawn: the survey has none.
  const placed: Placed[] = [];
  options.trees.forEach((tree, i) => {
    const [x, z] = spiral(i, layout);
    placed.push({
      tree,
      at: lift(x, z),
      seed: hashString(`${options.plotId}-${String(i)}`),
      detail: "full",
      group: "focus",
      label: `Tree ${String(i + 1)} of this plot: ${tree.species}, stem diameter ${String(tree.dbh)} cm, height ${String(tree.height)} m`,
    });
  });
  const ring = SPACING * Math.sqrt(options.trees.length + 0.6) + 2.2;
  const tallest = Math.max(...options.trees.map((t) => t.height), 6);
  const distance = Math.max(ring * 2.4, tallest * 1.3);
  const viewAngle = Math.PI * 1.25;

  const sr = rng(hashString(`${options.plotId}-saplings`));
  options.saplings.forEach((tree, i) => {
    let x = 0;
    let z = 0;
    for (let tries = 0; tries < 30; tries += 1) {
      const a = between(sr, 0, Math.PI * 2);
      const d = Math.sqrt(sr()) * (ring - 0.8);
      x = Math.cos(a) * d;
      z = Math.sin(a) * d;
      if (placed.every((p) => Math.hypot(p.at.x - x, p.at.z - z) > 1.1)) break;
    }
    placed.push({
      tree,
      at: lift(x, z),
      seed: hashString(`${options.plotId}-s${String(i)}`),
      detail: "full",
      group: "sapling",
      label: `Sapling ${String(i + 1)} of this plot: ${tree.species}, stem diameter ${String(tree.dbh)} cm, height ${String(tree.height)} m`,
    });
  });

  // Context trees fill the spiral beyond the rope, except along the line of sight to the plot.
  let slot = options.trees.length + 5;
  const facing = (x: number, z: number): number => {
    const a = Math.atan2(z, x) - viewAngle;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  };
  options.context.forEach((tree, i) => {
    let [x, z] = spiral(slot, layout);
    while (Math.hypot(x, z) < distance + 6 && facing(x, z) < 0.45) {
      slot += 1;
      [x, z] = spiral(slot, layout);
    }
    slot += 1;
    placed.push({
      tree,
      at: lift(x, z),
      seed: hashString(`${options.plotId}-c${String(i)}`),
      detail: "low",
      group: "context",
      label: `Context tree from another plot of this site: ${tree.species}, stem diameter ${String(tree.dbh)} cm, height ${String(tree.height)} m`,
    });
  });

  // Mud, darker where it stays wet, greener with algae at the waterline, and shaded under crowns.
  const mudTex = mud();
  mudTex.map.repeat.set(40, 40);
  mudTex.bump.repeat.set(40, 40);
  const segments = options.light ? 180 : 260;
  const groundGeometry = new THREE.PlaneGeometry(260, 260, segments, segments);
  groundGeometry.rotateX(-Math.PI / 2);
  const gpos = groundGeometry.getAttribute("position");
  const colours = new Float32Array(gpos.count * 3);
  const crowns = placed
    .filter((p) => p.group !== "sapling")
    .map((p) => ({
      x: p.at.x,
      z: p.at.z,
      r: 1.2 + formOf(p.tree.species).crownWidth * p.tree.height * 0.25,
    }));
  for (let i = 0; i < gpos.count; i += 1) {
    const x = gpos.getX(i);
    const z = gpos.getZ(i);
    const y = groundAt(x, z);
    gpos.setY(i, y);
    const wet = THREE.MathUtils.clamp(1 - (y - water) / 0.4, 0, 1);
    const algae = Math.exp(-Math.pow((y - water - 0.06) / 0.06, 2)) * 0.6;
    let shade = 0;
    for (const c of crowns) {
      const d2 = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d2 < c.r * c.r * 4) shade += Math.exp(-d2 / (c.r * c.r)) * 0.18;
    }
    const base = (0.95 - wet * 0.3) * (1 - Math.min(shade, 0.45));
    colours[i * 3] = base * (1 - algae * 0.25);
    colours[i * 3 + 1] = base * (0.93 + algae * 0.12);
    colours[i * 3 + 2] = base * (0.8 - algae * 0.15);
  }
  groundGeometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  groundGeometry.computeVertexNormals();
  const groundMaterial = new THREE.MeshStandardMaterial({
    map: mudTex.map,
    bumpMap: mudTex.bump,
    bumpScale: 1.4,
    roughness: 0.78,
    vertexColors: true,
  });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.receiveShadow = true;
  scene.add(ground);

  // Silty estuary water with reflections of the trees and sky.
  const ripples = waterNormals();
  const waterMesh = new Water(new THREE.PlaneGeometry(400, 400), {
    textureWidth: options.light ? 256 : 512,
    textureHeight: options.light ? 256 : 512,
    waterNormals: ripples,
    sunDirection: sun.clone().normalize(),
    sunColor: "#fff1d8",
    waterColor: "#2b281b",
    distortionScale: 0.9,
    fog: true,
    alpha: 0.95,
  });
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = water;
  const waterSize = waterMesh.material.uniforms.size;
  if (waterSize !== undefined) waterSize.value = 6;
  scene.add(waterMesh);

  const barkTex = bark();
  const leafTex = { narrow: leaves("narrow"), broad: leaves("broad") };
  const rootGeometry = new THREE.ConeGeometry(1, 1, 6, 1, true);
  rootGeometry.translate(0, 0.5, 0);
  const rootMaterial = new THREE.MeshStandardMaterial({ color: "#5a4c3c", roughness: 0.95 });
  const finGeometry = wedge();
  const leafGeometry = new THREE.PlaneGeometry(1, 1);
  const leafDepth = {
    narrow: new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: leafTex.narrow,
      alphaTest: 0.45,
    }),
    broad: new THREE.MeshDepthMaterial({
      depthPacking: THREE.RGBADepthPacking,
      map: leafTex.broad,
      alphaTest: 0.45,
    }),
  };
  const time = { value: 0 };
  const disposables: { dispose(): void }[] = [
    groundGeometry,
    groundMaterial,
    mudTex.map,
    mudTex.bump,
    ripples,
    waterMesh.geometry,
    waterMesh.material,
    barkTex.map,
    barkTex.normal,
    leafTex.narrow,
    leafTex.broad,
    rootGeometry,
    rootMaterial,
    finGeometry,
    leafGeometry,
    leafDepth.narrow,
    leafDepth.broad,
    environment,
    pmrem,
  ];

  /**
   * Leaves light as one rounded crown rather than as many flat cards, and sway a little.
   * The normal is turned so that, after the instance rotation, it points out from the crown.
   */
  function leafMaterial(
    colour: string,
    shape: "narrow" | "broad",
    centre: THREE.Vector3,
  ): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({
      map: leafTex[shape],
      color: colour,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.88,
      envMapIntensity: 0.18,
    });
    const sway = options.reducedMotion ? "0.0" : "1.0";
    m.onBeforeCompile = (shader) => {
      shader.uniforms.uTime = time;
      shader.uniforms.uCrown = { value: centre };
      shader.vertexShader = `uniform float uTime;\nuniform vec3 uCrown;\n${shader.vertexShader}`
        .replace(
          "#include <beginnormal_vertex>",
          `vec3 outward = normalize(instanceMatrix[3].xyz - uCrown + vec3(0.0, 0.4, 0.0));
          vec3 objectNormal = normalize(transpose(mat3(instanceMatrix)) * mix(outward, normal, 0.25));`,
        )
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec3 base = instanceMatrix[3].xyz;
          float wave = sin(uTime * 1.3 + base.x * 0.35 + base.z * 0.27) * 0.04 * base.y * 0.08 * ${sway};
          transformed.x += wave;
          transformed.z += wave * 0.6;`,
        );
    };
    disposables.push(m);
    return m;
  }

  const pickable = new Map<THREE.Object3D, string>();
  const highlight = new Map<THREE.Object3D, THREE.MeshStandardMaterial>();
  const groups = {
    focus: new THREE.Group(),
    context: new THREE.Group(),
    sapling: new THREE.Group(),
  };
  scene.add(groups.focus, groups.context, groups.sapling);
  const markLevel = Math.max(water + 0.9, 0.6);

  for (const p of placed) {
    const form = formOf(p.tree.species);
    const built = buildTree(form, p.tree.height, p.tree.dbh, p.seed, p.detail, groundAt, p.at);
    stainWood(built.wood, markLevel - p.at.y);
    const holder = new THREE.Group();
    holder.position.copy(p.at);

    const woodMaterial = new THREE.MeshStandardMaterial({
      map: barkTex.map,
      normalMap: barkTex.normal,
      normalScale: new THREE.Vector2(0.9, 0.9),
      color: form.bark,
      roughness: 1,
      envMapIntensity: 0.25,
      vertexColors: true,
    });
    const wood = new THREE.Mesh(built.wood, woodMaterial);
    wood.castShadow = true;
    wood.receiveShadow = true;
    holder.add(wood);
    disposables.push(built.wood, woodMaterial);

    // Leaves inside the crown get less light than those on the outside.
    const centre = new THREE.Vector3();
    built.leaves.forEach((m) => centre.add(new THREE.Vector3().setFromMatrixPosition(m)));
    centre.divideScalar(Math.max(built.leaves.length, 1));
    let reach = 0.5;
    built.leaves.forEach((m) => {
      reach = Math.max(reach, new THREE.Vector3().setFromMatrixPosition(m).distanceTo(centre));
    });
    const foliage = new THREE.InstancedMesh(
      leafGeometry,
      leafMaterial(form.leaf, form.leafShape, centre),
      built.leaves.length,
    );
    const tint = new THREE.Color();
    const r = rng(p.seed + 1);
    built.leaves.forEach((m, i) => {
      foliage.setMatrixAt(i, m);
      const outer = new THREE.Vector3().setFromMatrixPosition(m).distanceTo(centre) / reach;
      const lightness = (0.5 + 0.5 * Math.min(outer * 1.2, 1)) * between(r, 0.85, 1.1);
      tint.setRGB(lightness * between(r, 0.95, 1.05), lightness, lightness * between(r, 0.9, 1.0));
      foliage.setColorAt(i, tint);
    });
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    foliage.customDepthMaterial = leafDepth[form.leafShape];
    holder.add(foliage);

    if (built.roots.length > 0) {
      const roots = new THREE.InstancedMesh(rootGeometry, rootMaterial, built.roots.length);
      built.roots.forEach((m, i) => {
        roots.setMatrixAt(i, m);
      });
      roots.castShadow = p.detail === "full";
      roots.receiveShadow = true;
      holder.add(roots);
    }
    if (built.buttresses.length > 0) {
      const fins = new THREE.InstancedMesh(finGeometry, woodMaterial, built.buttresses.length);
      built.buttresses.forEach((m, i) => {
        fins.setMatrixAt(i, m);
      });
      fins.castShadow = true;
      holder.add(fins);
    }

    groups[p.group].add(holder);
    for (const part of [wood, foliage]) {
      pickable.set(part, p.label);
      highlight.set(part, woodMaterial);
    }
  }

  // Litter and crab burrows on the exposed mud inside and around the plot.
  const litterTex = fallenLeaf();
  const flat = new THREE.PlaneGeometry(1, 1);
  flat.rotateX(-Math.PI / 2);
  const litterMaterial = new THREE.MeshStandardMaterial({
    map: litterTex,
    alphaTest: 0.5,
    roughness: 0.9,
    color: "#b59a62",
  });
  const holeGeometry = new THREE.CircleGeometry(1, 10);
  holeGeometry.rotateX(-Math.PI / 2);
  const holeMaterial = new THREE.MeshStandardMaterial({ color: "#1d1812", roughness: 1 });
  const litterCount = options.light ? 260 : 600;
  const holeCount = options.light ? 220 : 500;
  const litter = new THREE.InstancedMesh(flat, litterMaterial, litterCount);
  const holes = new THREE.InstancedMesh(holeGeometry, holeMaterial, holeCount);
  const dr = rng(hashString(`${options.plotId}-floor`));
  const spot = (limit: number): THREE.Vector3 | null => {
    for (let tries = 0; tries < 8; tries += 1) {
      const a = between(dr, 0, Math.PI * 2);
      const d = Math.sqrt(dr()) * limit;
      const x = Math.cos(a) * d;
      const z = Math.sin(a) * d;
      const y = groundAt(x, z);
      if (y > water + 0.02) return new THREE.Vector3(x, y, z);
    }
    return null;
  };
  const hidden = new THREE.Matrix4().makeScale(0, 0, 0);
  for (let i = 0; i < litterCount; i += 1) {
    const at = spot(ring + 14);
    const m =
      at === null
        ? hidden
        : new THREE.Matrix4().compose(
            at.add(new THREE.Vector3(0, 0.01, 0)),
            new THREE.Quaternion().setFromAxisAngle(
              new THREE.Vector3(0, 1, 0),
              between(dr, 0, Math.PI * 2),
            ),
            new THREE.Vector3(between(dr, 0.06, 0.11), 1, between(dr, 0.06, 0.11)),
          );
    litter.setMatrixAt(i, m);
  }
  for (let i = 0; i < holeCount; i += 1) {
    const at = spot(ring + 18);
    const size = between(dr, 0.012, 0.035);
    holes.setMatrixAt(
      i,
      at === null
        ? hidden
        : new THREE.Matrix4().compose(
            at.add(new THREE.Vector3(0, 0.006, 0)),
            new THREE.Quaternion(),
            new THREE.Vector3(size, 1, size),
          ),
    );
  }
  litter.receiveShadow = true;
  holes.receiveShadow = true;
  scene.add(litter, holes);
  disposables.push(litterTex, flat, litterMaterial, holeGeometry, holeMaterial);

  // Drawn boundary around this plot's trees, on stakes, and a 2 m ranging pole for scale.
  const rope: THREE.Vector3[] = [];
  for (let i = 0; i <= 96; i += 1) {
    const a = (i / 96) * Math.PI * 2;
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    rope.push(new THREE.Vector3(x, Math.max(groundAt(x, z), water) + 0.35, z));
  }
  const ropeGeometry = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(rope, true),
    192,
    0.01,
    4,
    true,
  );
  const ropeMaterial = new THREE.MeshStandardMaterial({ color: "#d9cfa6", roughness: 0.85 });
  scene.add(new THREE.Mesh(ropeGeometry, ropeMaterial));
  const stakeGeometry = new THREE.CylinderGeometry(0.025, 0.02, 0.6, 6);
  const stakeMaterial = new THREE.MeshStandardMaterial({ color: "#8f7049", roughness: 0.9 });
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2;
    const stake = new THREE.Mesh(stakeGeometry, stakeMaterial);
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    stake.position.set(x, groundAt(x, z) + 0.2, z);
    stake.castShadow = true;
    scene.add(stake);
  }
  const poleTex = pole();
  const poleGeometry = new THREE.CylinderGeometry(0.02, 0.02, 2, 10);
  const poleMaterial = new THREE.MeshStandardMaterial({ map: poleTex, roughness: 0.6 });
  const rangingPole = new THREE.Mesh(poleGeometry, poleMaterial);
  const polePoint = new THREE.Vector3(
    Math.cos(viewAngle + 0.3) * ring * 0.85,
    0,
    Math.sin(viewAngle + 0.3) * ring * 0.85,
  );
  rangingPole.position.copy(lift(polePoint.x, polePoint.z)).add(new THREE.Vector3(0, 0.95, 0));
  rangingPole.castShadow = true;
  scene.add(rangingPole);
  disposables.push(
    ropeGeometry,
    ropeMaterial,
    stakeGeometry,
    stakeMaterial,
    poleTex,
    poleGeometry,
    poleMaterial,
  );

  // Two viewpoints: above the plot, and standing at the rope at eye height.
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 1;
  controls.maxDistance = 180;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  controls.listenToKeyEvents(renderer.domElement);
  const view = (name: View): void => {
    if (name === "overview") {
      camera.position.set(
        Math.cos(viewAngle) * distance,
        Math.max(4, tallest * 0.55),
        Math.sin(viewAngle) * distance,
      );
      controls.target.set(0, tallest * 0.32, 0);
      camera.fov = 50;
    } else {
      const edge = ring + 0.6;
      const x = Math.cos(viewAngle) * edge;
      const z = Math.sin(viewAngle) * edge;
      camera.position.set(x, Math.max(groundAt(x, z), water) + 1.6, z);
      controls.target.set(0, 3.2, 0);
      camera.fov = 62;
    }
    camera.updateProjectionMatrix();
    controls.update();
  };
  view("overview");

  // Pointer: name the tree under it and light its stem.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  let lit: THREE.MeshStandardMaterial | null = null;
  const onMove = (event: PointerEvent): void => {
    const box = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster
      .intersectObjects([...pickable.keys()], false)
      .find((h) => h.object.parent?.parent?.visible !== false);
    const material = hit === undefined ? undefined : highlight.get(hit.object);
    if (lit !== null && lit !== material) lit.emissive.setHex(0x000000);
    lit = material ?? null;
    if (lit !== null) lit.emissive.setHex(0x3a2a00);
    options.onHover(hit === undefined ? null : (pickable.get(hit.object) ?? null));
  };
  renderer.domElement.addEventListener("pointermove", onMove);

  const resize = (): void => {
    const { width, height } = host.getBoundingClientRect();
    renderer.setSize(width, height);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  const timer = new THREE.Timer();
  const waterTime = waterMesh.material.uniforms.time;
  let frame = 0;
  const loop = (): void => {
    timer.update();
    const t = timer.getElapsed();
    if (!options.reducedMotion) {
      time.value = t;
      if (waterTime !== undefined) waterTime.value = t * 0.4;
    }
    controls.update();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  };
  loop();

  return {
    setContext(show: boolean) {
      groups.context.visible = show;
    },
    view,
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointermove", onMove);
      controls.dispose();
      for (const d of disposables) d.dispose();
      for (const s of [sky, skyCopy]) {
        s.geometry.dispose();
        s.material.dispose();
      }
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
