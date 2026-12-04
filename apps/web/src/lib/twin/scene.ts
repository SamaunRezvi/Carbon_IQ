import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Water } from "three/examples/jsm/objects/Water.js";
import { type Assets, SKY_SUN } from "./assets";
import { fbm } from "./noise";
import { between, hashString, rng } from "./random";
import { formOf } from "./species";
import { forestBand, groundLayer } from "./surroundings";
import { fallenLeaf, leafSpray, pole, waterNormals } from "./textures";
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
  readonly assets: Assets;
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
    const shade = 0.62 + mudLine * 0.23 + silt * 0.2;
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
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("tabindex", "0");
  const { assets } = options;
  const sharp = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  // A photographed sky (partly cloudy, sun high) lights the scene and fills the background.
  // Its horizon colour sets the haze, so distant mud fades into the sky without a seam.
  const scene = new THREE.Scene();
  scene.background = assets.sky;
  scene.backgroundIntensity = 0.85;
  scene.fog = new THREE.Fog("#9a9fac", 45, 260);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(assets.sky).texture;
  scene.environment = environment;
  scene.environmentIntensity = 1;

  // The sun where it is in the photo, so shadows agree with the sky.
  const azimuth = (SKY_SUN.u - 0.5) * Math.PI * 2;
  const elevation = (0.5 - SKY_SUN.v) * Math.PI;
  const sun = new THREE.Vector3(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.sin(azimuth),
  );

  scene.add(new THREE.HemisphereLight("#dfe6ee", "#5d6440", 0.5));
  const light = new THREE.DirectionalLight("#fff0dc", 2.9);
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
  // The sun over the viewer's shoulder and to one side: crowns lit, stems and roots modelled.
  const viewAngle = azimuth - 0.75;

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

  // Context trees fill the spiral beyond the rope, leaving a strip clear around the plot and a
  // wider gap along the line of sight, so the plot can be seen from the overview.
  let slot = options.trees.length + 5;
  const facing = (x: number, z: number): number => {
    const a = Math.atan2(z, x) - viewAngle;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  };
  options.context.forEach((tree, i) => {
    let [x, z] = spiral(slot, layout);
    while (
      Math.hypot(x, z) < ring + 4 ||
      (Math.hypot(x, z) < distance + 10 && facing(x, z) < 0.62)
    ) {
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

  // Photographed mud, darker and glossy where it stays wet, greener with algae at the waterline,
  // shaded under crowns, with broad patches so the tiled photo does not read as a pattern.
  const tiles = 260 / 2.2;
  for (const t of [assets.mud.map, assets.mud.normal, assets.mud.rough]) {
    t.repeat.set(tiles, tiles);
    t.anisotropy = sharp;
  }
  const segments = options.light ? 180 : 260;
  const groundGeometry = new THREE.PlaneGeometry(260, 260, segments, segments);
  groundGeometry.rotateX(-Math.PI / 2);
  const gpos = groundGeometry.getAttribute("position");
  const colours = new Float32Array(gpos.count * 3);
  const wetness = new Float32Array(gpos.count);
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
    const wet = THREE.MathUtils.clamp(1 - (y - water) / 0.35, 0, 1);
    const puddle = THREE.MathUtils.smoothstep(fbm(x * 0.09 + 3, z * 0.09 + 7, 3, 13), 0.6, 0.72);
    wetness[i] = Math.max(wet, puddle * 0.8);
    const algae = Math.exp(-Math.pow((y - water - 0.06) / 0.07, 2)) * 0.5;
    const patch = fbm(x * 0.05 + 40, z * 0.05 + 40, 3, 17) - 0.5;
    let shade = 0;
    for (const c of crowns) {
      const d2 = (c.x - x) ** 2 + (c.z - z) ** 2;
      if (d2 < c.r * c.r * 4) shade += Math.exp(-d2 / (c.r * c.r)) * 0.16;
    }
    const base = (1.08 + patch * 0.35 - (wetness[i] ?? 0) * 0.28) * (1 - Math.min(shade, 0.4));
    colours[i * 3] = base * (0.98 - algae * 0.25 + patch * 0.05);
    colours[i * 3 + 1] = base * (0.97 + algae * 0.1);
    colours[i * 3 + 2] = base * (0.95 - algae * 0.2);
  }
  groundGeometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  groundGeometry.setAttribute("wet", new THREE.BufferAttribute(wetness, 1));
  groundGeometry.computeVertexNormals();
  const groundMaterial = new THREE.MeshStandardMaterial({
    map: assets.mud.map,
    normalMap: assets.mud.normal,
    normalScale: new THREE.Vector2(1.1, 1.1),
    roughnessMap: assets.mud.rough,
    roughness: 1,
    vertexColors: true,
    envMapIntensity: 0.8,
  });
  // Wet mud is smooth enough to mirror the sky; its relief also softens under the film of water.
  groundMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `attribute float wet;\nvarying float vWet;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWet = wet;",
      );
    shader.fragmentShader = `varying float vWet;\n${shader.fragmentShader}`
      .replace(
        "#include <roughnessmap_fragment>",
        "#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, vWet);",
      )
      .replace(
        "#include <normal_fragment_maps>",
        "#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, vWet * 0.6));",
      );
  };
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.receiveShadow = true;
  scene.add(ground);

  // Silty estuary water with reflections of the trees and sky.
  const ripples = waterNormals();
  const waterMesh = new Water(new THREE.PlaneGeometry(1600, 1600), {
    textureWidth: options.light ? 256 : 512,
    textureHeight: options.light ? 256 : 512,
    waterNormals: ripples,
    sunDirection: sun.clone().normalize(),
    sunColor: "#fff1d8",
    waterColor: "#3a3626",
    distortionScale: 0.9,
    fog: true,
    alpha: 0.95,
  });
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = water;
  const waterSize = waterMesh.material.uniforms.size;
  if (waterSize !== undefined) waterSize.value = 6;
  scene.add(waterMesh);

  for (const t of [assets.bark.map, assets.bark.normal]) t.anisotropy = sharp;
  const leafTex = {
    narrow: leafSpray(assets.leaves, "narrow"),
    broad: leafSpray(assets.leaves, "broad"),
  };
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
    ripples,
    waterMesh.geometry,
    waterMesh.material,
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
      // The leaves are photographed, so the species colour only nudges them.
      color: new THREE.Color(colour).lerp(new THREE.Color("#ffffff"), 0.35),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      roughness: 0.72,
      envMapIntensity: 0.12,
      // Sunlight passing through leaves keeps shaded foliage green rather than sky blue.
      emissive: new THREE.Color(colour).multiplyScalar(0.22),
      emissiveMap: leafTex[shape],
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

  const marks: { at: THREE.Vector3; radius: number }[] = [];
  for (const p of placed) {
    const form = formOf(p.tree.species);
    const built = buildTree(form, p.tree.height, p.tree.dbh, p.seed, p.detail, groundAt, p.at);
    stainWood(built.wood, markLevel - p.at.y);
    const holder = new THREE.Group();
    holder.position.copy(p.at);

    const woodMaterial = new THREE.MeshStandardMaterial({
      map: assets.bark.map,
      normalMap: assets.bark.normal,
      normalScale: new THREE.Vector2(1.2, 1.2),
      // The bark is photographed; the species colour only shifts it a little.
      color: new THREE.Color(form.bark).lerp(new THREE.Color("#ffffff"), 0.55).multiplyScalar(1.1),
      roughness: 1,
      envMapIntensity: 0.6,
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
    if (p.group === "focus" && built.breast !== null) {
      marks.push({ at: built.breast.at.clone().add(p.at), radius: built.breast.radius });
    }
    for (const part of [wood, foliage]) {
      pickable.set(part, p.label);
      highlight.set(part, woodMaterial);
    }
  }

  // The stand beyond the context trees, and the ground layer: ferns, bank grass, fallen wood.
  const contextReach = Math.max(
    distance + 8,
    ...placed.filter((p) => p.group === "context").map((p) => Math.hypot(p.at.x, p.at.z) + 3),
  );
  const band = forestBand({
    heights: [...options.context, ...options.trees].map((t) => t.height),
    inner: contextReach,
    outer: 165,
    count: options.light ? 380 : 900,
    seed: hashString(`${options.plotId}-band`),
    water,
    groundAt,
    leafTexture: leafTex.broad,
    bark: assets.bark,
  });
  scene.add(band.group);
  const floor = groundLayer({
    ...assets.plants,
    seed: hashString(`${options.plotId}-ground`),
    water,
    ring,
    reach: contextReach,
    light: options.light,
    stems: placed.map((p) => new THREE.Vector2(p.at.x, p.at.z)),
    groundAt,
  });
  scene.add(floor.group);
  disposables.push(...band.disposables, ...floor.disposables);

  // Litter and crab burrows on the exposed mud inside and around the plot.
  const litterTex = fallenLeaf(assets.leaves);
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

  // Field marks, drawn: each measured tree carries a paint band at 1.3 m, where its diameter is
  // taken, and the plot is fenced with orange flagging tape on stakes, as survey crews do.
  const bandGeometry = new THREE.CylinderGeometry(1, 1, 1, 20, 1, true);
  const bandMaterial = new THREE.MeshStandardMaterial({ color: "#e9c440", roughness: 0.55 });
  const bands = new THREE.InstancedMesh(bandGeometry, bandMaterial, Math.max(marks.length, 1));
  bands.count = marks.length;
  marks.forEach((m, i) => {
    bands.setMatrixAt(
      i,
      new THREE.Matrix4().compose(
        m.at,
        new THREE.Quaternion(),
        new THREE.Vector3(m.radius * 1.04 + 0.004, 0.07, m.radius * 1.04 + 0.004),
      ),
    );
  });
  bands.receiveShadow = true;
  scene.add(bands);

  const stakes = 12;
  const tapeHeight = 1.0;
  const tape: THREE.Vector3[] = [];
  const perSpan = 10;
  for (let i = 0; i < stakes * perSpan; i += 1) {
    const a = (i / (stakes * perSpan)) * Math.PI * 2;
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    // The tape sags a little between stakes.
    const sag = Math.sin(((i % perSpan) / perSpan) * Math.PI) * 0.14;
    tape.push(new THREE.Vector3(x, Math.max(groundAt(x, z), water) + tapeHeight - sag, z));
  }
  const ropeGeometry = new THREE.TubeGeometry(
    new THREE.CatmullRomCurve3(tape, true),
    stakes * perSpan * 2,
    0.014,
    4,
    true,
  );
  const ropeMaterial = new THREE.MeshStandardMaterial({ color: "#ee6a22", roughness: 0.6 });
  const ropeMesh = new THREE.Mesh(ropeGeometry, ropeMaterial);
  ropeMesh.castShadow = true;
  scene.add(ropeMesh);
  const stakeGeometry = new THREE.CylinderGeometry(0.025, 0.02, tapeHeight + 0.35, 6);
  const stakeMaterial = new THREE.MeshStandardMaterial({ color: "#8f7049", roughness: 0.9 });
  for (let i = 0; i < stakes; i += 1) {
    const a = (i / stakes) * Math.PI * 2;
    const stake = new THREE.Mesh(stakeGeometry, stakeMaterial);
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    stake.position.set(x, groundAt(x, z) + (tapeHeight + 0.35) / 2 - 0.15, z);
    stake.castShadow = true;
    scene.add(stake);
  }
  disposables.push(bandGeometry, bandMaterial);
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
      // A drone's view: high and to one side, looking down across the plot at about 30 degrees.
      const reach = Math.max(ring * 2.25, tallest * 1.5);
      const pitch = THREE.MathUtils.degToRad(30);
      const lookY = tallest * 0.24;
      camera.position.set(
        Math.cos(viewAngle) * reach * Math.cos(pitch),
        lookY + reach * Math.sin(pitch),
        Math.sin(viewAngle) * reach * Math.cos(pitch),
      );
      controls.target.set(0, lookY, 0);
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
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
