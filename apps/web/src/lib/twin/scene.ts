import * as THREE from "three";
import { Sky } from "three/examples/jsm/objects/Sky.js";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { fbm } from "./noise";
import { formOf } from "./species";
import { hashString, rng, between } from "./random";
import { bark, leaves as leafTexture, mud, pole } from "./textures";
import { buildTree } from "./tree";

export interface TwinTree {
  readonly species: string;
  readonly dbh: number;
  readonly height: number;
}

export interface TwinOptions {
  readonly plotId: string;
  readonly trees: readonly TwinTree[];
  /** Trees measured in other subplots of the same site, drawn around the plot for context. */
  readonly context: readonly TwinTree[];
  readonly position: string | null;
  readonly onHover: (text: string | null) => void;
  readonly reducedMotion: boolean;
}

export interface Twin {
  setContext(show: boolean): void;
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

export function createTwin(host: HTMLElement, options: TwinOptions): Twin {
  const renderer = new THREE.WebGLRenderer({
    antialias: true,
    powerPreference: "high-performance",
  });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 0.62;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("tabindex", "0");

  const scene = new THREE.Scene();
  const horizon = new THREE.Color("#c9d2cf");
  scene.fog = new THREE.Fog(horizon, 90, 300);

  // Sky and the light it casts. A morning sun, low enough to give long shadows.
  const sun = new THREE.Vector3().setFromSphericalCoords(
    1,
    THREE.MathUtils.degToRad(58),
    THREE.MathUtils.degToRad(135),
  );
  const sky = new Sky();
  sky.scale.setScalar(1000);
  const uniforms = sky.material.uniforms;
  const setUniform = (name: string, value: unknown): void => {
    const u = uniforms[name];
    if (u !== undefined) u.value = value;
  };
  setUniform("turbidity", 7);
  setUniform("rayleigh", 1.6);
  setUniform("mieCoefficient", 0.006);
  setUniform("mieDirectionalG", 0.8);
  setUniform("sunPosition", sun);
  scene.add(sky);

  const pmrem = new THREE.PMREMGenerator(renderer);
  const skyScene = new THREE.Scene();
  const skyCopy = new Sky();
  skyCopy.scale.setScalar(1000);
  for (const [k, v] of Object.entries(uniforms)) {
    const target = skyCopy.material.uniforms[k];
    if (target !== undefined) target.value = v.value as unknown;
  }
  skyScene.add(skyCopy);
  const environment = pmrem.fromScene(skyScene).texture;
  scene.environment = environment;
  scene.environmentIntensity = 0.35;

  scene.add(new THREE.HemisphereLight("#d9e4ea", "#3d3326", 0.35));
  const light = new THREE.DirectionalLight("#ffe9cc", 2.4);
  light.position.copy(sun).multiplyScalar(80);
  light.castShadow = true;
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.camera.left = -45;
  light.shadow.camera.right = 45;
  light.shadow.camera.top = 45;
  light.shadow.camera.bottom = -45;
  light.shadow.camera.far = 220;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.03;
  scene.add(light);

  // Mud.
  const water = waterLevel(options.position);
  const mudTex = mud();
  mudTex.map.repeat.set(36, 36);
  mudTex.bump.repeat.set(36, 36);
  const groundGeometry = new THREE.PlaneGeometry(260, 260, 260, 260);
  groundGeometry.rotateX(-Math.PI / 2);
  const pos = groundGeometry.getAttribute("position");
  const colours: number[] = [];
  for (let i = 0; i < pos.count; i += 1) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const y = groundAt(x, z);
    pos.setY(i, y);
    // Mud just above the waterline stays wet and dark.
    const wet = THREE.MathUtils.clamp(1 - (y - water) / 0.35, 0, 1);
    const shade = 0.95 - wet * 0.32;
    colours.push(shade, shade * 0.93, shade * 0.8);
  }
  groundGeometry.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  groundGeometry.computeVertexNormals();
  const groundMaterial = new THREE.MeshStandardMaterial({
    map: mudTex.map,
    bumpMap: mudTex.bump,
    bumpScale: 1.2,
    roughness: 0.82,
    vertexColors: true,
  });
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.receiveShadow = true;
  scene.add(ground);

  // Turbid estuary water in the low ground.
  const waterMaterial = new THREE.MeshPhysicalMaterial({
    color: "#3f3b2c",
    roughness: 0.12,
    metalness: 0,
    transparent: true,
    opacity: 0.9,
    envMapIntensity: 0.45,
  });
  const waterMesh = new THREE.Mesh(new THREE.PlaneGeometry(260, 260), waterMaterial);
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = water;
  waterMesh.receiveShadow = true;
  scene.add(waterMesh);

  // Shared materials and parts.
  const barkTex = bark();
  const leafTex = leafTexture();
  const rootGeometry = new THREE.ConeGeometry(1, 1, 6, 1, true);
  rootGeometry.translate(0, 0.5, 0);
  const rootMaterial = new THREE.MeshStandardMaterial({ color: "#4f4437", roughness: 0.95 });
  const finGeometry = wedge();
  const leafGeometry = new THREE.PlaneGeometry(1, 1);
  const leafDepth = new THREE.MeshDepthMaterial({
    depthPacking: THREE.RGBADepthPacking,
    map: leafTex,
    alphaTest: 0.45,
  });
  const time = { value: 0 };
  const disposables: { dispose(): void }[] = [
    groundGeometry,
    groundMaterial,
    mudTex.map,
    mudTex.bump,
    waterMaterial,
    waterMesh.geometry,
    barkTex,
    leafTex,
    rootGeometry,
    rootMaterial,
    finGeometry,
    leafGeometry,
    leafDepth,
    environment,
    pmrem,
  ];

  function leafMaterial(colour: string): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({
      map: leafTex,
      color: colour,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      roughness: 0.75,
    });
    if (!options.reducedMotion) {
      m.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = time;
        shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
          vec3 base = instanceMatrix[3].xyz;
          float sway = sin(uTime * 1.4 + base.x * 0.35 + base.z * 0.27) * 0.05 * (base.y * 0.08);
          transformed.x += sway;
          transformed.z += sway * 0.6;`,
        );
      };
    }
    disposables.push(m);
    return m;
  }

  const pickable = new Map<THREE.Object3D, string>();
  const highlight = new Map<THREE.Object3D, THREE.MeshStandardMaterial>();
  const focus = new THREE.Group();
  const context = new THREE.Group();
  scene.add(focus, context);

  function plant(
    tree: TwinTree,
    at: THREE.Vector3,
    seed: number,
    detail: "full" | "low",
    group: THREE.Group,
    label: string,
  ): void {
    const form = formOf(tree.species);
    const built = buildTree(form, tree.height, tree.dbh, seed, detail, groundAt, at);
    const holder = new THREE.Group();
    holder.position.copy(at);

    const woodMaterial = new THREE.MeshStandardMaterial({
      map: barkTex,
      color: form.bark,
      roughness: 1,
      envMapIntensity: 0.25,
    });
    const wood = new THREE.Mesh(built.wood, woodMaterial);
    wood.castShadow = true;
    wood.receiveShadow = true;
    holder.add(wood);
    disposables.push(built.wood, woodMaterial);

    const foliage = new THREE.InstancedMesh(
      leafGeometry,
      leafMaterial(form.leaf),
      built.leaves.length,
    );
    const tint = new THREE.Color();
    const r = rng(seed + 1);
    built.leaves.forEach((m, i) => {
      foliage.setMatrixAt(i, m);
      tint.setHSL(0, 0, between(r, 0.78, 1.05));
      foliage.setColorAt(i, tint);
    });
    foliage.castShadow = true;
    foliage.receiveShadow = true;
    foliage.customDepthMaterial = leafDepth;
    holder.add(foliage);

    if (built.roots.length > 0) {
      const roots = new THREE.InstancedMesh(rootGeometry, rootMaterial, built.roots.length);
      built.roots.forEach((m, i) => {
        roots.setMatrixAt(i, m);
      });
      roots.castShadow = detail === "full";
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

    group.add(holder);
    for (const part of [wood, foliage]) {
      pickable.set(part, label);
      highlight.set(part, woodMaterial);
    }
  }

  const layout = rng(hashString(options.plotId));
  const lift = (x: number, z: number): THREE.Vector3 => new THREE.Vector3(x, groundAt(x, z), z);
  options.trees.forEach((tree, i) => {
    const [x, z] = spiral(i, layout);
    plant(
      tree,
      lift(x, z),
      hashString(`${options.plotId}-${String(i)}`),
      "full",
      focus,
      `Tree ${String(i + 1)} of this plot: ${tree.species}, stem diameter ${String(tree.dbh)} cm, height ${String(tree.height)} m`,
    );
  });
  const ring = SPACING * Math.sqrt(options.trees.length + 0.6) + 2.2;
  const tallest = Math.max(...options.trees.map((t) => t.height), 6);
  const distance = Math.max(ring * 2.4, tallest * 1.3);
  const viewAngle = Math.PI * 1.25;
  // Context trees fill the spiral beyond the rope, except along the line of sight to the plot.
  let slot = options.trees.length + 5;
  options.context.forEach((tree, i) => {
    let [x, z] = spiral(slot, layout);
    while (
      Math.hypot(x, z) < distance + 6 &&
      Math.abs(
        Math.atan2(Math.sin(Math.atan2(z, x) - viewAngle), Math.cos(Math.atan2(z, x) - viewAngle)),
      ) < 0.45
    ) {
      slot += 1;
      [x, z] = spiral(slot, layout);
    }
    slot += 1;
    plant(
      tree,
      lift(x, z),
      hashString(`${options.plotId}-c${String(i)}`),
      "low",
      context,
      `Context tree from another plot of this site: ${tree.species}, stem diameter ${String(tree.dbh)} cm, height ${String(tree.height)} m`,
    );
  });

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
    0.012,
    4,
    true,
  );
  const ropeMaterial = new THREE.MeshStandardMaterial({ color: "#e9dfb8", roughness: 0.8 });
  scene.add(new THREE.Mesh(ropeGeometry, ropeMaterial));
  const stakeGeometry = new THREE.CylinderGeometry(0.025, 0.02, 0.6, 6);
  const stakeMaterial = new THREE.MeshStandardMaterial({ color: "#9a7b52", roughness: 0.9 });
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
  poleTex.repeat.set(1, 1);
  const poleGeometry = new THREE.CylinderGeometry(0.02, 0.02, 2, 10);
  const poleMaterial = new THREE.MeshStandardMaterial({ map: poleTex, roughness: 0.6 });
  const rangingPole = new THREE.Mesh(poleGeometry, poleMaterial);
  rangingPole.position.copy(lift(ring * 0.72, ring * 0.72)).add(new THREE.Vector3(0, 1, 0));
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

  // Camera a little above the crowns of the nearest trees, outside the plot.
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 900);
  camera.position.set(
    Math.cos(viewAngle) * distance,
    Math.max(4, tallest * 0.55),
    Math.sin(viewAngle) * distance,
  );
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.set(0, tallest * 0.32, 0);
  controls.enableDamping = true;
  controls.minDistance = 3;
  controls.maxDistance = 180;
  controls.maxPolarAngle = Math.PI / 2 - 0.03;
  controls.listenToKeyEvents(renderer.domElement);
  controls.update();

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
      .find((h) => h.object.visible && h.object.parent?.parent?.visible !== false);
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
  let frame = 0;
  const loop = (): void => {
    timer.update();
    time.value = timer.getElapsed();
    controls.update();
    renderer.render(scene, camera);
    frame = requestAnimationFrame(loop);
  };
  loop();

  return {
    setContext(show: boolean) {
      context.visible = show;
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      renderer.domElement.removeEventListener("pointermove", onMove);
      controls.dispose();
      for (const d of disposables) d.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
      skyCopy.geometry.dispose();
      skyCopy.material.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
