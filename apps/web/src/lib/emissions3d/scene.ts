import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import type { Kiln } from "@carbon-iq/simulator/emissions";
import { SKY_SUN } from "../twin/assets";
import { createPost } from "../twin/atmosphere";
import type { KilnAssets } from "./assets";
import { buildKiln, type Anchor, type KilnModel } from "./kiln";
import { createKit } from "./kit";
import { createPlume, WIND } from "./smoke";
import { dryingRows, plumeAmount, smokeDarkness } from "./sizes";
import { puffTexture } from "./textures";
import { buildSite, buildWorld, type Site, type YardAnchor } from "./yard";

/**
 * The brick kiln in 3D: a drawn brickfield on dry-season farmland with the chosen kiln, sized from
 * the cited layout, and a plume whose amount follows the kiln's simulated emission.
 */

export type LabelId = Anchor | YardAnchor | "plume";

export interface OnScreen {
  readonly id: LabelId;
  readonly x: number;
  readonly y: number;
  readonly shown: boolean;
}

export interface KilnState {
  readonly kiln: Kiln;
  readonly bricks: number;
  /** The kiln's simulated emission, t CO2e a year, at the published values. */
  readonly tonnes: number;
}

export interface KilnViewOptions {
  readonly assets: KilnAssets;
  readonly light: boolean;
  readonly reducedMotion: boolean;
  readonly onFrame: (labels: readonly OnScreen[]) => void;
}

export interface KilnView {
  show(state: KilnState): void;
  /** Back to the starting view of the kiln shown. */
  frame(): void;
  dispose(): void;
}

export function createKilnView(host: HTMLElement, options: KilnViewOptions): KilnView {
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance",
  });
  // Resolution follows the frame rate, as in the plot twin.
  const sharpest = Math.min(window.devicePixelRatio, 2);
  const softest = Math.min(sharpest, 1);
  let pixelRatio = options.light ? Math.min(sharpest, 1.5) : sharpest;
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("tabindex", "0");
  renderer.domElement.setAttribute(
    "aria-label",
    "Drawn 3D view of the brick kiln; drag to turn it",
  );
  const sharp = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);
  const { assets } = options;

  const scene = new THREE.Scene();
  scene.background = assets.sky;
  scene.backgroundIntensity = 0.85;
  // Dry-season haze over the plains: warmer and closer than the coastal haze of the twin.
  const haze = new THREE.Fog("#b1aca3", 140, 760);
  scene.fog = haze;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(assets.sky).texture;
  pmrem.dispose();
  scene.environment = environment;
  scene.environmentIntensity = 0.9;

  // The sun where it is in the sky photo, so shadows agree with the sky.
  const azimuth = (SKY_SUN.u - 0.5) * Math.PI * 2;
  const elevation = (0.5 - SKY_SUN.v) * Math.PI;
  const sun = new THREE.Vector3(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.sin(azimuth),
  );
  scene.add(new THREE.HemisphereLight("#e2e4e6", "#6a5a44", 0.55));
  const light = new THREE.DirectionalLight("#fff0dc", 2.8);
  light.position.copy(sun).multiplyScalar(200);
  light.castShadow = true;
  const reachShadow = 95;
  light.shadow.mapSize.set(options.light ? 1024 : 2048, options.light ? 1024 : 2048);
  light.shadow.camera.left = -reachShadow;
  light.shadow.camera.right = reachShadow;
  light.shadow.camera.top = reachShadow;
  light.shadow.camera.bottom = -reachShadow;
  light.shadow.camera.near = 20;
  light.shadow.camera.far = 420;
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.05;
  scene.add(light);
  scene.add(light.target);

  const kit = createKit(assets, sharp);
  const world = buildWorld(kit, options.light);
  scene.add(world.group);

  const puff = puffTexture(5);
  const plume = createPlume({
    texture: puff,
    max: options.light ? 170 : 340,
    startSize: 2.6,
    endSize: 24,
    life: 17,
    rise: 3.8,
    sun,
  });
  const wisps = createPlume({
    texture: puff,
    max: options.light ? 40 : 90,
    startSize: 0.5,
    endSize: 3.6,
    life: 5,
    rise: 0.9,
    sun,
  });
  wisps.setDarkness(0.22);
  scene.add(plume.mesh, wisps.mesh);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.5, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 12;
  controls.maxDistance = 460;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.zoomToCursor = true;
  controls.autoRotate = !options.reducedMotion;
  controls.autoRotateSpeed = 0.3;
  const stopTurning = (): void => {
    controls.autoRotate = false;
  };
  controls.addEventListener("start", stopTurning);

  let model: KilnModel | null = null;
  let site: Site | null = null;
  let shownKiln: Kiln | null = null;
  let shownRows = -1;
  let amount = 0;

  // Seen from the front and to the left, with the sun from the right: lit faces and shadows both
  // show the shape.
  const viewFrom = new THREE.Vector3(-0.5, 0.25, 0.83).normalize();
  interface Flight {
    readonly fromPos: THREE.Vector3;
    readonly fromAim: THREE.Vector3;
    readonly toPos: THREE.Vector3;
    readonly toAim: THREE.Vector3;
    readonly start: number;
  }
  let flight: Flight | null = null;
  let now = 0;
  const goal = (): { pos: THREE.Vector3; aim: THREE.Vector3 } => {
    if (model === null) return { pos: new THREE.Vector3(0, 60, 120), aim: new THREE.Vector3() };
    const h = model.layout.chimney.metres;
    // Tall chimneys pull the view up and back so the top and the smoke stay in frame.
    const aim = new THREE.Vector3(
      0,
      Math.max(5, h * 0.36),
      (model.reach.front - model.reach.back) / 2,
    );
    // A narrow frame, as on a phone held upright, backs off until the kiln's length fits.
    const across = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const fit = (model.reach.x * 0.95) / across;
    const distance = Math.max(model.reach.x * 1.5, h * 3.3, 85, fit);
    return { pos: aim.clone().addScaledVector(viewFrom, distance), aim };
  };
  const frame = (instant: boolean): void => {
    const { pos, aim } = goal();
    if (instant || options.reducedMotion) {
      camera.position.copy(pos);
      controls.target.copy(aim);
      flight = null;
      return;
    }
    flight = {
      fromPos: camera.position.clone(),
      fromAim: controls.target.clone(),
      toPos: pos,
      toAim: aim,
      start: now,
    };
  };

  const rebuild = (kiln: Kiln, bricks: number): void => {
    const first = model === null;
    if (site !== null) {
      scene.remove(site.group);
      site.dispose();
    }
    if (kiln !== shownKiln || model === null) {
      if (model !== null) {
        scene.remove(model.group);
        model.dispose();
      }
      model = buildKiln(kit, kiln, options.light);
      scene.add(model.group);
      plume.setSources([model.mouth], model.mouthRadius * 0.6);
      wisps.setSources(model.vents, 0.1);
      plume.setDarkness(smokeDarkness(kiln));
    }
    site = buildSite(kit, model, bricks, options.light);
    scene.add(site.group);
    const { reach } = model;
    world.setYard(
      (reach.front - reach.back) / 2 + 14,
      reach.x + 55,
      (reach.front + reach.back) / 2 + 45,
    );
    const changedKiln = kiln !== shownKiln;
    shownKiln = kiln;
    shownRows = dryingRows(bricks);
    if (first) frame(true);
    else if (changedKiln) frame(false);
  };

  let width = 1;
  let height = 1;
  const post = createPost(renderer, scene, camera, options.light);
  const resize = (): void => {
    const rect = host.getBoundingClientRect();
    width = Math.max(rect.width, 1);
    height = Math.max(rect.height, 1);
    renderer.setSize(width, height);
    post.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();

  // Drawing stops while the view is off screen.
  let onScreen = true;
  const sight = new IntersectionObserver((entries) => {
    const was = onScreen;
    onScreen = entries.some((e) => e.isIntersecting);
    if (onScreen && !was) {
      timer.reset();
      loop();
    }
  });
  sight.observe(host);

  const labelPoint = (id: LabelId): THREE.Vector3 | undefined => {
    if (model === null) return undefined;
    if (id === "plume") {
      return model.mouth
        .clone()
        .addScaledVector(WIND, 3.5)
        .add(new THREE.Vector3(0, 9, 0));
    }
    if (id === "hacks" || id === "stacks" || id === "coal") return site?.anchors[id];
    return model.anchors[id];
  };
  const IDS: readonly LabelId[] = [
    "chimney",
    "plume",
    "holes",
    "fan",
    "roof",
    "cars",
    "hacks",
    "stacks",
    "coal",
  ];
  const projected = new THREE.Vector3();
  const report = (): void => {
    const out: OnScreen[] = [];
    for (const id of IDS) {
      const at = labelPoint(id);
      if (at === undefined) continue;
      if (id === "plume" && amount <= 0) continue;
      projected.copy(at).project(camera);
      const shown = projected.z < 1 && Math.abs(projected.x) < 0.96 && Math.abs(projected.y) < 0.94;
      out.push({
        id,
        x: (projected.x * 0.5 + 0.5) * width,
        y: (-projected.y * 0.5 + 0.5) * height,
        shown,
      });
    }
    options.onFrame(out);
  };

  const timer = new THREE.Timer();
  let raf = 0;
  let frameTime = 1 / 60;
  let sinceChange = 0;
  const adapt = (delta: number): void => {
    frameTime = frameTime * 0.95 + delta * 0.05;
    sinceChange += 1;
    if (sinceChange < 90) return;
    let next = pixelRatio;
    if (frameTime > 1 / 30) next = Math.max(softest, pixelRatio - 0.25);
    else if (frameTime > 1 / 40) next = Math.max(softest, pixelRatio - 0.15);
    else if (frameTime < 1 / 57) next = Math.min(sharpest, pixelRatio + 0.1);
    if (Math.abs(next - pixelRatio) < 0.01) return;
    pixelRatio = next;
    sinceChange = 0;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    post.setSize(width, height);
  };
  const loop = (): void => {
    cancelAnimationFrame(raf);
    if (!onScreen) return;
    timer.update();
    now = timer.getElapsed();
    const delta = Math.min(timer.getDelta(), 0.1);
    adapt(delta);
    if (flight !== null) {
      const k = THREE.MathUtils.smootherstep(Math.min((now - flight.start) / 1.6, 1), 0, 1);
      camera.position.lerpVectors(flight.fromPos, flight.toPos, k);
      controls.target.lerpVectors(flight.fromAim, flight.toAim, k);
      if (k >= 1) flight = null;
    }
    controls.update(delta);
    // The shadow box follows the view across the yard.
    light.target.position.set(controls.target.x, 0, controls.target.z);
    light.position.copy(light.target.position).addScaledVector(sun, 200);
    plume.update(delta, camera, options.reducedMotion);
    wisps.update(delta, camera, options.reducedMotion);
    post.render(now);
    report();
    raf = requestAnimationFrame(loop);
  };

  return {
    show(state) {
      const rows = dryingRows(state.bricks);
      if (state.kiln !== shownKiln || rows !== shownRows) rebuild(state.kiln, state.bricks);
      amount = plumeAmount(state.tonnes);
      plume.setRate(amount * (options.light ? 10 : 20));
      wisps.setRate(amount > 0 ? (options.light ? 4 : 8) : 0);
      if (raf === 0) loop();
    },
    frame() {
      frame(false);
    },
    dispose() {
      cancelAnimationFrame(raf);
      observer.disconnect();
      sight.disconnect();
      controls.removeEventListener("start", stopTurning);
      controls.dispose();
      if (site !== null) site.dispose();
      if (model !== null) model.dispose();
      world.dispose();
      plume.dispose();
      wisps.dispose();
      puff.dispose();
      kit.dispose();
      environment.dispose();
      post.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
