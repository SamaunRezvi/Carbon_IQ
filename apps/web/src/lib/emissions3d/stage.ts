import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { SKY_SUN } from "../twin/assets";
import { createFinish } from "./finish";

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
  /** Refresh shadows after a model change and start drawing if idle. */
  start(): void;
  readonly snapshot: () => Promise<Blob>;
  dispose(): void;
}

export function createStage(host: HTMLElement, o: StageOptions): Stage {
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance",
  });
  // Resolution follows the frame rate, as in the plot twin.
  const preferred = THREE.MathUtils.clamp(
    window.devicePixelRatio,
    o.light ? 1.5 : 2,
    o.light ? 2 : 3,
  );
  let sharpest = preferred;
  let softest = 1;
  let pixelRatio = sharpest;
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.21;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  // The moving leaves sway only in the colour pass. All shadow casters are
  // static until a model is rebuilt or the camera pans to another area.
  renderer.shadowMap.autoUpdate = false;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("tabindex", "0");
  renderer.domElement.setAttribute("aria-label", o.label);
  const sharp = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  const scene = new THREE.Scene();
  const haze = new THREE.Fog("#ced9dd", 20, 400);
  // Fade the photographed sky to the exact fog colour at the tree line.
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1800, 48, 24),
    new THREE.ShaderMaterial({
      uniforms: { panorama: { value: o.sky }, mist: { value: haze.color } },
      side: THREE.BackSide,
      depthWrite: false,
      vertexShader: `varying vec3 direction;
      void main(){direction=position;gl_Position=projectionMatrix*vec4(mat3(viewMatrix)*position,1.0);}`,
      fragmentShader: `#include <common>
      varying vec3 direction;
      uniform sampler2D panorama;
      uniform vec3 mist;
      void main(){
        vec3 ray=normalize(direction);
        vec3 sky=texture2D(panorama,equirectUv(ray)).rgb*vec3(1.3,1.66,1.85);
        gl_FragColor=vec4(mix(mist,sky,smoothstep(0.0,0.124,ray.y)),1.0);
      }`,
    }),
  );
  dome.frustumCulled = false;
  dome.renderOrder = 10;
  scene.add(dome);
  scene.fog = haze;
  const pmrem = new THREE.PMREMGenerator(renderer);
  const environment = pmrem.fromEquirectangular(o.sky);
  pmrem.dispose();
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.78;

  // Keep the sky's sun azimuth and lower the key for longer afternoon shadows.
  const azimuth = (SKY_SUN.u - 0.5) * Math.PI * 2;
  const elevation = (0.5 - SKY_SUN.v) * Math.PI * 0.72;
  const sun = new THREE.Vector3(
    Math.cos(elevation) * Math.cos(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.sin(azimuth),
  );
  scene.add(new THREE.HemisphereLight("#e1eeff", "#958064", 0.85));
  const light = new THREE.DirectionalLight("#ffe2b5", 3.76);
  light.castShadow = true;
  const reach = o.shadowReach;
  light.shadow.mapSize.set(o.light ? 1536 : 3072, o.light ? 1536 : 3072);
  light.shadow.camera.left = -reach;
  light.shadow.camera.right = reach;
  light.shadow.camera.top = reach;
  light.shadow.camera.bottom = -reach;
  light.shadow.camera.near = 20;
  light.shadow.camera.far = 420;
  light.shadow.bias = -0.00016;
  light.shadow.radius = 2.4;
  light.shadow.normalBias = 0.035;
  scene.add(light, light.target);

  const camera = new THREE.PerspectiveCamera(40, 1, 0.13, 3000);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = o.minDistance;
  controls.maxDistance = o.maxDistance;
  controls.maxPolarAngle = Math.PI / 2 - 0.05;
  // Off-centre dolly rays can put the pivot underneath the terrain.
  // Dolly along the orbit radius and keep right-drag and touch pans horizontal.
  controls.zoomToCursor = false;
  controls.screenSpacePanning = false;
  const confine = (): void => {
    const target = controls.target;
    const x = THREE.MathUtils.clamp(target.x, -210, 210);
    const z = THREE.MathUtils.clamp(target.z, -210, 210);
    camera.position.x += x - target.x;
    camera.position.z += z - target.z;
    target.set(x, Math.max(0.35, target.y), z);
    // Clear the flooded plain and raised roads even at minimum zoom.
    const floor = Math.max(1.75, target.y + 0.14);
    if (camera.position.y < floor) {
      camera.position.y = floor;
      camera.lookAt(target);
    }
  };
  // Keep the composed shot stable. Dragging during a reset takes control immediately.
  const stopFlight = (): void => {
    flight = null;
  };
  controls.addEventListener("start", stopFlight);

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
  const post = createFinish(renderer, scene, camera, o.light);
  const resize = (): void => {
    const rect = host.getBoundingClientRect();
    width = Math.max(rect.width, 1);
    height = Math.max(rect.height, 1);
    const budget = o.light ? 1500000 : 5200000;
    sharpest = Math.min(
      preferred,
      Math.sqrt(budget / (width * height)),
      renderer.capabilities.maxTextureSize / Math.max(width, height),
    );
    softest = Math.min(sharpest, o.light ? 1 : 1.25);
    pixelRatio = sharpest;
    renderer.setPixelRatio(pixelRatio);
    renderer.setSize(width, height);
    post.setSize();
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
    post.setSize();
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
    confine();
    camera.updateMatrixWorld();
    const range = controls.getDistance();
    haze.near = Math.max(4, range * 0.55);
    haze.far = 360 + range * 1.45;
    const sx = Math.round(controls.target.x / 4) * 4;
    const sz = Math.round(controls.target.z / 4) * 4;
    if (
      light.target.position.x !== sx ||
      light.target.position.z !== sz ||
      renderer.shadowMap.needsUpdate
    ) {
      light.target.position.set(sx, 0, sz);
      light.position.copy(light.target.position).addScaledVector(sun, 200);
      renderer.shadowMap.needsUpdate = true;
    }
    for (const tick of ticks) tick(delta, now);
    post.render();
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
          projected.z >= -1 &&
          projected.z < 1 &&
          Math.abs(projected.x) < 0.96 &&
          Math.abs(projected.y) < 0.94;
        return {
          id,
          x: (projected.x * 0.5 + 0.5) * width,
          y: (-projected.y * 0.5 + 0.5) * height,
          shown,
        };
      });
    },
    // Render overlapping tiles at native resolution so a still never needs
    // a full 8K multisample framebuffer. Freeze animation across all tiles.
    async snapshot() {
      const canvas = document.createElement("canvas");
      const ratio = 7680 / Math.max(width, height);
      const w = (canvas.width = Math.round(width * ratio));
      const h = (canvas.height = Math.round(height * ratio));
      const ctx = canvas.getContext("2d", { alpha: false });
      if (!ctx) throw new Error("Canvas unavailable");
      const aspect = camera.aspect;
      const side = o.light ? 896 : 1440;
      const pad = 36;
      const size = side + 2 * pad;
      try {
        renderer.setDrawingBufferSize(size, size, 1);
        for (let y = 0; y < h; y += side) {
          for (let x = 0; x < w; x += side) {
            camera.setViewOffset(w, h, x - pad, y - pad, size, size);
            post.setSize();
            post.render();
            ctx.drawImage(renderer.domElement, pad, pad, side, side, x, y, side, side);
          }
        }
      } finally {
        camera.aspect = aspect;
        camera.clearViewOffset();
        renderer.setDrawingBufferSize(width, height, pixelRatio);
        post.setSize();
        post.render();
      }
      return new Promise<Blob>((resolve, reject) => {
        canvas.toBlob(
          (blob) => {
            canvas.width = canvas.height = 1;
            if (blob) resolve(blob);
            else reject(new Error("Image encoding failed"));
          },
          "image/jpeg",
          0.98,
        );
      });
    },
    start() {
      renderer.shadowMap.needsUpdate = true;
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
      controls.removeEventListener("start", stopFlight);
      controls.dispose();
      dome.material.dispose();
      dome.geometry.dispose();
      light.shadow.dispose();
      environment.dispose();
      post.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
