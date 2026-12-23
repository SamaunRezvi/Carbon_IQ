import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { shadeRgb } from "../soil-shade";

/**
 * The soil core of one subplot as the paper describes taking it: an open-faced gouge auger,
 * 1 m long, pushed in near the subplot centre, with a sample cut from the middle of each layer.
 * Depth is to scale (one unit is 10 cm); the width is widened so thin layers can be seen.
 */

export interface CoreLayer {
  /** Depths in cm. */
  readonly top: number;
  readonly bottom: number;
  readonly coredTop: number;
  readonly coredBottom: number;
  /** Null when no sample of the layer was kept. */
  readonly bulkDensity: number | null;
}

export interface CoreOptions {
  readonly layers: readonly CoreLayer[];
  readonly bulkDensityRange: readonly [number, number];
  /** What the canvas shows, for screen readers. */
  readonly label: string;
}

export interface CoreView {
  /** Back to the first view. */
  reset(): void;
  dispose(): void;
}

const UNIT_CM = 10;
const RADIUS = 0.85;
const STEEL_GAP = 0.06;
const TICKS = [0, 10, 30, 50, 75, 100] as const;
// Far enough back that the handle, the whole core and the tip fit a tall, narrow frame.
const START = new THREE.Vector3(-23, 1, -12);
const AIM = new THREE.Vector3(0, -4.3, 0);

const depth = (cm: number): number => -cm / UNIT_CM;

/** The page colour as rgb: browsers may report lab() or oklch(), which three.js cannot read. */
function rgbOf(css: string): string {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  if (g === null) return "rgb(90,90,90)";
  g.fillStyle = css;
  g.fillRect(0, 0, 1, 1);
  const [r = 90, gr = 90, b = 90] = g.getImageData(0, 0, 1, 1).data;
  return `rgb(${String(r)},${String(gr)},${String(b)})`;
}

function hatchTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 64;
  canvas.height = 64;
  const g = canvas.getContext("2d");
  if (g !== null) {
    g.strokeStyle = "rgba(255,255,255,0.6)";
    g.lineWidth = 5;
    for (let i = -64; i <= 64; i += 16) {
      g.beginPath();
      g.moveTo(i, 64);
      g.lineTo(i + 64, 0);
      g.stroke();
    }
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

function textSprite(text: string, color: string): THREE.Sprite {
  const canvas = document.createElement("canvas");
  // Three times the layout size, for sharp letters on dense screens.
  canvas.width = 160 * 3;
  canvas.height = 48 * 3;
  const g = canvas.getContext("2d");
  if (g !== null) {
    g.scale(3, 3);
    g.font = "30px 'Times New Roman', Tinos, 'Noto Serif Bengali', serif";
    g.fillStyle = color;
    g.textAlign = "right";
    g.textBaseline = "middle";
    g.fillText(text, 154, 24);
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }),
  );
  sprite.scale.set(3.4, 1.02, 1);
  return sprite;
}

export function createSoilCoreView(host: HTMLElement, o: CoreOptions): CoreView {
  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("role", "img");
  renderer.domElement.setAttribute("tabindex", "0");
  renderer.domElement.setAttribute("aria-label", o.label);
  renderer.domElement.style.touchAction = "none";

  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight("#ffffff", "#5a4a3a", 1.6));
  const sun = new THREE.DirectionalLight("#ffffff", 2.2);
  sun.position.set(-8, 6, -10);
  scene.add(sun);

  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 200);
  camera.position.copy(START);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(AIM);
  controls.enablePan = false;
  controls.minDistance = 7;
  controls.maxDistance = 45;

  // Everything made here is freed on dispose.
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g);
  const own = <T extends THREE.Material>(m: T): T => (materials.push(m), m);

  const ink = rgbOf(getComputedStyle(host).color || "#444");
  const hatch = hatchTexture();
  textures.push(hatch);

  // The open face of the gouge looks towards -x; the curved back holds the soil.
  for (const l of o.layers) {
    const height = (l.bottom - l.top) / UNIT_CM;
    const middle = depth((l.top + l.bottom) / 2);
    if (l.bulkDensity === null) {
      const ghost = keep(
        new THREE.CylinderGeometry(RADIUS, RADIUS, height, 24, 1, false, 0, Math.PI),
      );
      const edges = new THREE.LineSegments(
        keep(new THREE.EdgesGeometry(ghost, 30)),
        own(new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.35 })),
      );
      edges.position.y = middle;
      scene.add(edges);
      continue;
    }
    const [r, g, b] = shadeRgb(l.bulkDensity, o.bulkDensityRange);
    const soil = own(
      new THREE.MeshStandardMaterial({
        color: new THREE.Color(`rgb(${String(r)},${String(g)},${String(b)})`),
        roughness: 0.95,
        metalness: 0,
      }),
    );
    const body = new THREE.Mesh(
      keep(new THREE.CylinderGeometry(RADIUS, RADIUS, height, 32, 1, false, 0, Math.PI)),
      soil,
    );
    body.position.y = middle;
    scene.add(body);

    const face = new THREE.Mesh(keep(new THREE.PlaneGeometry(2 * RADIUS, height)), soil);
    face.rotation.y = -Math.PI / 2;
    face.position.set(0, middle, 0);
    scene.add(face);

    // The part the sample was cut from, hatched as in the drawn column.
    const coredHeight = (l.coredBottom - l.coredTop) / UNIT_CM;
    const cut = hatch.clone();
    cut.repeat.set(1, coredHeight / 0.6);
    cut.needsUpdate = true;
    textures.push(cut);
    const cored = new THREE.Mesh(
      keep(new THREE.PlaneGeometry(RADIUS * 0.9, coredHeight)),
      own(new THREE.MeshBasicMaterial({ map: cut, transparent: true, depthWrite: false })),
    );
    cored.rotation.y = -Math.PI / 2;
    cored.position.set(-0.01, depth((l.coredTop + l.coredBottom) / 2), 0);
    scene.add(cored);
  }

  // Layer boundaries across the open face.
  const line = own(new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.5 }));
  for (const cm of TICKS) {
    const y = depth(cm);
    const across = new THREE.Line(
      keep(
        new THREE.BufferGeometry().setFromPoints([
          new THREE.Vector3(-0.02, y, -RADIUS - 0.25),
          new THREE.Vector3(-0.02, y, RADIUS),
        ]),
      ),
      line,
    );
    scene.add(across);
    const tag = textSprite(cm === 0 ? "0 cm" : String(cm), ink);
    tag.position.set(-0.5, y, -RADIUS - 2.3);
    scene.add(tag);
    materials.push(tag.material);
    if (tag.material.map !== null) textures.push(tag.material.map);
  }

  // The steel gouge: a half pipe behind the soil, a cutting tip, a shaft and a T handle.
  const steel = own(
    new THREE.MeshStandardMaterial({
      // Without a reflected sky a strongly metallic surface renders black, so this stays matte.
      color: "#b9c0c6",
      metalness: 0.35,
      roughness: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  const pipeRadius = RADIUS + STEEL_GAP;
  const pipe = new THREE.Mesh(
    keep(new THREE.CylinderGeometry(pipeRadius, pipeRadius, 10.3, 40, 1, true, 0, Math.PI)),
    steel,
  );
  pipe.position.y = -5.05;
  scene.add(pipe);
  const tip = new THREE.Mesh(
    keep(new THREE.ConeGeometry(pipeRadius, 0.9, 40, 1, true, 0, Math.PI)),
    steel,
  );
  tip.rotation.x = Math.PI;
  tip.position.y = -10.65;
  scene.add(tip);
  const shaft = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.13, 0.13, 2.4, 16)), steel);
  shaft.position.set(0.45, 1.3, 0);
  scene.add(shaft);
  const handle = new THREE.Mesh(keep(new THREE.CylinderGeometry(0.16, 0.16, 3.2, 16)), steel);
  handle.rotation.x = Math.PI / 2;
  handle.position.set(0.45, 2.5, 0);
  scene.add(handle);

  // Drawn only when something changes, so an idle panel costs nothing.
  const render = (): void => {
    renderer.render(scene, camera);
  };
  const fit = (): void => {
    const width = Math.max(1, host.clientWidth);
    const height = Math.max(1, host.clientHeight);
    renderer.setSize(width, height, false);
    renderer.domElement.style.width = "100%";
    renderer.domElement.style.height = "100%";
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    render();
  };
  controls.addEventListener("change", render);
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  controls.update();
  fit();

  return {
    reset() {
      camera.position.copy(START);
      controls.target.copy(AIM);
      controls.update();
      render();
    },
    dispose() {
      resize.disconnect();
      controls.removeEventListener("change", render);
      controls.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
