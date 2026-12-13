import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { SKY_SUN } from "../twin/assets";
import { createPost } from "../twin/atmosphere";

/**
 * What every emission view shares: a renderer whose resolution follows the frame rate, the
 * photographed sky and the sun placed where it is in the photo, dry-season haze, a camera that
 * can be turned and zoomed, and a loop that stops while the view is off screen.
 */

export interface OnScreen<Id extends string> {
  readonly id: Id;
  readonly x: number;
  readonly y: number;
  readonly shown: boolean;
}

export interface StageOptions {
  readonly sky: THREE.Texture;
  readonly light: boolean;
  readonly reducedMotion: boolean;
  /** What the canvas is, for screen readers. */
  readonly label: string;
  /** Half the width of the area that takes sharp shadows, in metres. */
  readonly shadowReach: number;
  readonly minDistance: number;
  readonly maxDistance: number;
}

export interface Stage {
  readonly renderer: THREE.WebGLRenderer;
  readonly scene: THREE.Scene;
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  /** Direction towards the sun. */
  readonly sun: THREE.Vector3;
  readonly haze: THREE.Fog;
  /** Texture sharpness the device allows. */
  readonly sharp: number;
  width(): number;
  height(): number;
  /** Moves the camera to look at a point, gliding there unless asked not to. */
  fly(position: THREE.Vector3, aim: THREE.Vector3, instant: boolean): void;
  /** Called every frame before drawing, with the seconds since the last frame and since start. */
  onTick(tick: (delta: number, now: number) => void): void;
  /** Screen positions of labelled points, for labels laid over the canvas. */
  project<Id extends string>(points: readonly (readonly [Id, THREE.Vector3])[]): OnScreen<Id>[];
  /** Starts drawing if it is not already. */
  start(): void;
  dispose(): void;
}

export function createStage(host: HTMLElement, o: StageOptions): Stage {
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance",
  });
  // Resolution follows the frame rate, as in the plot twin.
  const sharpest = Math.min(window.devicePixelRatio, 2);
  const softest = Math.min(sharpest, 1);
  let pixelRatio = o.light ? Math.min(sharpest, 1.5) : sharpest;
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("tabindex", "0");
  renderer.domElement.setAttribute("aria-label", o.label);
  const sharp = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const scene = new THREE.Scene();
  scene.background = o.sky;
  scene.backgroundIntensity = 0.85;
  // Dry-season haze over the plains: it greys the grove line of the far villages, not the fields
  // in front of them.
  const haze = new THREE.Fog("#b4bab9", 240, 1350);
  scene.fog = haze;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(o.sky).texture;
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
  light.castShadow = true;
  const reach = o.shadowReach;
  light.shadow.mapSize.set(o.light ? 1024 : 2048, o.light ? 1024 : 2048);
  light.shadow.camera.left = -reach;
  light.shadow.camera.right = reach;
  light.shadow.camera.top = reach;
  light.shadow.camera.bottom = -reach;
  light.shadow.camera.near = 20;
  light.shadow.camera.far = 420;
  light.shadow.bias = -0.0005;
  light.shadow.normalBias = 0.05;
  scene.add(light, light.target);

  const camera = new THREE.PerspectiveCamera(38, 1, 0.3, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = o.minDistance;
  controls.maxDistance = o.maxDistance;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  controls.zoomToCursor = true;
  controls.autoRotate = !o.reducedMotion;
  controls.autoRotateSpeed = 0.3;
  const stopTurning = (): void => {
    controls.autoRotate = false;
  };
  controls.addEventListener("start", stopTurning);

  interface Flight {
    readonly fromPos: THREE.Vector3;
    readonly fromAim: THREE.Vector3;
    readonly toPos: THREE.Vector3;
    readonly toAim: THREE.Vector3;
    readonly start: number;
  }
  let flight: Flight | null = null;
  let now = 0;

  let width = 1;
  let height = 1;
  const post = createPost(renderer, scene, camera, o.light);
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

  const ticks: ((delta: number, now: number) => void)[] = [];
  const timer = new THREE.Timer();
  let raf = 0;
  let running = false;
  let onScreen = true;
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
    if (!onScreen || !running) return;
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
    // The shadow box follows the view.
    light.target.position.set(controls.target.x, 0, controls.target.z);
    light.position.copy(light.target.position).addScaledVector(sun, 200);
    for (const tick of ticks) tick(delta, now);
    post.render(now);
    raf = requestAnimationFrame(loop);
  };

  // Drawing stops while the view is off screen.
  const sight = new IntersectionObserver((entries) => {
    const was = onScreen;
    onScreen = entries.some((e) => e.isIntersecting);
    if (onScreen && !was) {
      timer.reset();
      loop();
    }
  });
  sight.observe(host);

  const projected = new THREE.Vector3();
  return {
    renderer,
    scene,
    camera,
    controls,
    sun,
    haze,
    sharp,
    width: () => width,
    height: () => height,
    fly(position, aim, instant) {
      if (instant || o.reducedMotion) {
        camera.position.copy(position);
        controls.target.copy(aim);
        flight = null;
        return;
      }
      flight = {
        fromPos: camera.position.clone(),
        fromAim: controls.target.clone(),
        toPos: position.clone(),
        toAim: aim.clone(),
        start: now,
      };
    },
    onTick(tick) {
      ticks.push(tick);
    },
    project(points) {
      return points.map(([id, at]) => {
        projected.copy(at).project(camera);
        const shown =
          projected.z < 1 && Math.abs(projected.x) < 0.96 && Math.abs(projected.y) < 0.94;
        return {
          id,
          x: (projected.x * 0.5 + 0.5) * width,
          y: (-projected.y * 0.5 + 0.5) * height,
          shown,
        };
      });
    },
    start() {
      if (running) return;
      running = true;
      timer.reset();
      loop();
    },
    dispose() {
      running = false;
      cancelAnimationFrame(raf);
      observer.disconnect();
      sight.disconnect();
      controls.removeEventListener("start", stopTurning);
      controls.dispose();
      environment.dispose();
      post.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
