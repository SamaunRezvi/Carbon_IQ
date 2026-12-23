import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import {
  BELOW_GROUND_EXAGGERATION as E,
  SLAB_THICKNESS,
  hasPneumatophores,
  type SectionLayer,
  type SectionStem,
} from "../cross-section";
import { shadeRgb } from "../soil-shade";
import { loadAssets } from "./assets";
import { between, hashString, rng } from "./random";
import { formOf, type Form } from "./species";
import { leafSpray } from "./textures";
import { buildTree } from "./tree";

/**
 * A slice through one subplot: its measured stems standing above ground, its soil layers below,
 * and roots drawn between. One unit is a metre above ground; below ground the depth is drawn
 * BELOW_GROUND_EXAGGERATION times deeper.
 */

export interface SectionOptions {
  readonly plotId: string;
  readonly stems: readonly SectionStem[];
  /** Empty when the plot has no soil core in the published files. */
  readonly layers: readonly SectionLayer[];
  readonly bulkDensityRange: readonly [number, number];
  /** What the canvas shows, for screen readers. */
  readonly label: string;
}

export interface SectionView {
  reset(): void;
  dispose(): void;
}

const HALF = 11;
const SOIL_CM = 100;
const below = (cm: number): number => -(cm / 100) * E;

/** Text that keeps the same size on screen however far the camera is. */
interface Tag {
  readonly sprite: THREE.Sprite;
  /** Height on screen, in CSS pixels. */
  readonly px: number;
  readonly aspect: number;
}

const ROW = 40;

function label(
  lines: readonly string[],
  colour: string,
  align: "left" | "right" | "center",
  px: number,
): Tag {
  const canvas = document.createElement("canvas");
  const font = "bold 32px 'Times New Roman', Tinos, 'Noto Serif Bengali', serif";
  const g = canvas.getContext("2d");
  let width = 64;
  if (g !== null) {
    g.font = font;
    width = Math.ceil(Math.max(...lines.map((t) => g.measureText(t).width))) + 8;
  }
  // Drawn at three times the layout size so the letters stay sharp when the view is enlarged.
  const k = 3;
  canvas.width = width * k;
  canvas.height = ROW * lines.length * k;
  if (g !== null) {
    g.scale(k, k);
    g.font = font;
    g.fillStyle = colour;
    g.textAlign = align;
    g.textBaseline = "middle";
    const x = align === "left" ? 4 : align === "right" ? width - 4 : width / 2;
    lines.forEach((t, i) => {
      g.fillText(t, x, ROW / 2 + i * ROW);
    });
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(
    new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthWrite: false,
      // Always readable: a leaf in front must not hide a depth mark or a tree number.
      depthTest: false,
      sizeAttenuation: false,
    }),
  );
  sprite.center.set(align === "left" ? 0 : align === "right" ? 1 : 0.5, 0.5);
  return { sprite, px: px * lines.length, aspect: width / (ROW * lines.length) };
}

export function createSectionView(host: HTMLElement, o: SectionOptions): SectionView {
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
  scene.add(new THREE.HemisphereLight("#f4f7ff", "#6b5a45", 1.5));
  const sun = new THREE.DirectionalLight("#fff6e8", 2.2);
  sun.position.set(-10, 24, 18);
  scene.add(sun);

  const tallest = Math.max(...o.stems.map((s) => s.height), 5);
  const top = Math.ceil(tallest / 5) * 5;
  // What has to stay in frame: the soil block, the axis at its left and the tallest crown.
  const box = {
    left: -HALF - 0.8,
    right: HALF + 1.6,
    bottom: below(SOIL_CM) - 0.6,
    top: top + 3,
  };
  const aim = new THREE.Vector3((box.left + box.right) / 2, (box.bottom + box.top) / 2, 0);
  const look = new THREE.Vector3(0.22, 0.12, 1).normalize();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 600);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(aim);
  controls.enablePan = false;
  controls.minDistance = 8;
  controls.maxDistance = 220;
  const half = (): number => Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
  // Room kept clear at each side for the depth marks, in CSS pixels.
  const MARGIN = 56;
  let frameWidth = 1;
  /** Back far enough for the whole section at the frame's shape. */
  const frame = (): void => {
    const fitHeight = (box.top - box.bottom) / 2 / half();
    const share = Math.max(0.4, (frameWidth - 2 * MARGIN) / frameWidth);
    const fitWidth = (box.right - box.left) / 2 / (half() * camera.aspect * share);
    camera.position.copy(aim).addScaledVector(look, Math.max(fitHeight, fitWidth) * 1.06);
    controls.target.copy(aim);
    controls.update();
  };

  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.BufferGeometry>(g: T): T => (geometries.push(g), g);
  const own = <T extends THREE.Material>(m: T): T => (materials.push(m), m);
  const tags: Tag[] = [];
  const add = (tag: Tag): THREE.Sprite => {
    const { sprite } = tag;
    materials.push(sprite.material);
    if (sprite.material.map !== null) textures.push(sprite.material.map);
    scene.add(sprite);
    tags.push(tag);
    return sprite;
  };
  // Near black on the light panel, near white on the dark one, so the marks read clearly.
  const ink = document.documentElement.classList.contains("dark") ? "#f4f4f4" : "#0b0b0b";

  // Soil: one translucent block per layer, so the drawn roots show through it.
  const front = SLAB_THICKNESS / 2;
  const edge = own(new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.45 }));
  const layers = o.layers.length > 0 ? o.layers : [{ top: 0, bottom: SOIL_CM, bulkDensity: null }];
  for (const l of layers) {
    const height = below(l.top) - below(l.bottom);
    const shape = keep(new THREE.BoxGeometry(2 * HALF, height, SLAB_THICKNESS));
    const colour =
      l.bulkDensity === null
        ? new THREE.Color("#a8a89c")
        : new THREE.Color(
            `rgb(${shadeRgb(l.bulkDensity, o.bulkDensityRange)
              .map((v) => String(v))
              .join(",")})`,
          );
    const block = new THREE.Mesh(
      shape,
      own(
        new THREE.MeshStandardMaterial({
          color: colour,
          roughness: 1,
          transparent: true,
          opacity: l.bulkDensity === null ? 0.18 : 0.58,
          depthWrite: false,
        }),
      ),
    );
    block.position.y = (below(l.top) + below(l.bottom)) / 2;
    block.renderOrder = 2;
    scene.add(block);
    const outline = new THREE.LineSegments(keep(new THREE.EdgesGeometry(shape)), edge);
    outline.position.copy(block.position);
    scene.add(outline);
  }
  // Depth marks at the left: metres above the ground, centimetres below it.
  const ticks: [number, string][] = [
    ...Array.from({ length: top / 5 + 1 }, (_, i): [number, string] => [
      i * 5,
      i === 0 ? "0" : `${String(i * 5)} m`,
    ]),
    ...[25, 50, 75, 100].map((cm): [number, string] => [below(cm), `${String(cm)} cm`]),
  ];
  const tickLine = own(
    new THREE.LineBasicMaterial({ color: ink, transparent: true, opacity: 0.6 }),
  );
  const axis = new THREE.Line(
    keep(
      new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-HALF - 0.3, below(SOIL_CM), front),
        new THREE.Vector3(-HALF - 0.3, top, front),
      ]),
    ),
    tickLine,
  );
  scene.add(axis);
  for (const [y, text] of ticks) {
    scene.add(
      new THREE.Line(
        keep(
          new THREE.BufferGeometry().setFromPoints([
            new THREE.Vector3(-HALF - 0.7, y, front),
            new THREE.Vector3(-HALF - 0.3, y, front),
          ]),
        ),
        tickLine,
      ),
    );
    const tag = add(label([text], ink, "right", 16));
    tag.position.set(-HALF - 0.9, y, front);
  }

  // Stems at their measured diameter (never thinner than 6 cm) up to the base of the crown;
  // the crown, drawn, ends at the measured height.
  const bark = own(new THREE.MeshStandardMaterial({ color: "#6f5c49", roughness: 0.95 }));
  const leaves = own(
    new THREE.MeshStandardMaterial({ color: "#5d7f45", roughness: 0.9, flatShading: true }),
  );
  const stemShape = keep(new THREE.CylinderGeometry(1, 1, 1, 12));
  stemShape.translate(0, 0.5, 0);
  const crownShape = keep(new THREE.IcosahedronGeometry(1, 2));
  const roots: THREE.BufferGeometry[] = [];
  // The plain stems and crowns stand in until the twin's own trees are ready, and stay if their
  // textures cannot be loaded.
  const simple = new THREE.Group();
  scene.add(simple);
  for (const s of o.stems) {
    const r = rng(hashString(`${o.plotId}-${s.tag}-roots`));
    const radius = Math.max(s.dbh / 200, 0.03);
    const crownDepth = s.height * 0.3;
    const stem = new THREE.Mesh(stemShape, bark);
    stem.position.set(s.x, 0, s.z);
    stem.scale.set(radius, s.height - crownDepth * 0.6, radius);
    simple.add(stem);
    const crown = new THREE.Mesh(crownShape, leaves);
    const spread = Math.min(Math.max(0.45 + s.dbh * 0.07, 0.4), 4.5);
    crown.position.set(s.x, s.height - crownDepth / 2, s.z);
    crown.scale.set(spread, crownDepth / 2, Math.min(spread, SLAB_THICKNESS / 2));
    crown.rotation.y = r() * Math.PI;
    simple.add(crown);
    if (s.kind === "tree") {
      const tag = add(label([s.tag], ink, "center", 16));
      tag.position.set(s.x, s.height + 0.6, s.z);
    }

    // Roots, drawn: cable roots spreading out under the stem, a few sinkers going down, and
    // for keora and baen short breathing roots rising from the cables.
    const reach = Math.min(Math.max(0.8 + s.dbh * 0.09, 0.6), 5);
    const thick = Math.max(s.dbh / 100 / 9, 0.012);
    const cables = Math.min(4 + Math.floor(s.dbh / 6), 10);
    for (let i = 0; i < cables; i += 1) {
      const a = (i / cables) * Math.PI * 2 + between(r, -0.3, 0.3);
      const length = reach * between(r, 0.6, 1.1);
      const sink = between(r, 12, 40);
      const at = (t: number, cm: number): THREE.Vector3 =>
        new THREE.Vector3(
          THREE.MathUtils.clamp(s.x + Math.cos(a) * length * t, -HALF + 0.1, HALF - 0.1),
          below(cm),
          THREE.MathUtils.clamp(s.z + Math.sin(a) * length * t, -front + 0.1, front - 0.1),
        );
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s.x, 0.05, s.z),
        at(0.25, sink * 0.6),
        at(0.65, sink),
        at(1, sink * 0.8),
      ]);
      roots.push(new THREE.TubeGeometry(curve, 10, thick, 5, false));
      if (hasPneumatophores(s.species)) {
        for (let k = 1; k <= 3; k += 1) {
          const p = curve.getPoint(0.3 + k * 0.2);
          const spike = new THREE.CylinderGeometry(0.008, 0.014, 0.28 - p.y, 5);
          spike.translate(p.x, (p.y + 0.28) / 2, p.z);
          roots.push(spike);
        }
      }
    }
    const sinkers = s.kind === "tree" ? 3 : 1;
    for (let i = 0; i < sinkers; i += 1) {
      const dx = between(r, -0.4, 0.4) * reach;
      const dz = between(r, -0.3, 0.3);
      const deep = s.kind === "tree" ? between(r, 55, 95) : between(r, 20, 40);
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(s.x, 0, s.z),
        new THREE.Vector3(s.x + dx * 0.4, below(deep * 0.5), s.z + dz * 0.5),
        new THREE.Vector3(
          THREE.MathUtils.clamp(s.x + dx, -HALF + 0.1, HALF - 0.1),
          below(deep),
          THREE.MathUtils.clamp(s.z + dz, -front + 0.1, front - 0.1),
        ),
      ]);
      roots.push(new THREE.TubeGeometry(curve, 8, thick * 0.8, 5, false));
    }
  }
  if (roots.length > 0) {
    // Typed as never null, but it returns null when the parts do not share attributes.
    const merged = mergeGeometries(roots, false) as THREE.BufferGeometry | null;
    for (const g of roots) g.dispose();
    if (merged !== null) {
      keep(merged);
      const rootMesh = new THREE.Mesh(
        merged,
        own(new THREE.MeshStandardMaterial({ color: "#8a7a62", roughness: 1 })),
      );
      rootMesh.renderOrder = 1;
      scene.add(rootMesh);
    }
  }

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
    frameWidth = width;
    // A screen-sized sprite's scale is a share of the view height at unit distance.
    const unit = (2 * half()) / height;
    for (const t of tags) t.sprite.scale.set(t.px * t.aspect * unit, t.px * unit, 1);
    if (!moved) frame();
    render();
  };
  // Until the visitor turns the view, a resize refits it.
  let moved = false;
  const turned = (): void => {
    moved = true;
  };
  controls.addEventListener("start", turned);
  controls.addEventListener("change", render);
  const resize = new ResizeObserver(fit);
  resize.observe(host);
  fit();

  // The twin's own trees: the same photographed bark and leaves and the same branching by
  // species, at the measured height and diameter. Cut at the ground so no root flare shows
  // inside the soil. Branches, crowns and leaves are drawn, as in the twin.
  let gone = false;
  loadAssets()
    .then((assets) => {
      if (gone) return;
      const clip = [new THREE.Plane(new THREE.Vector3(0, 1, 0), 0)];
      renderer.localClippingEnabled = true;
      const spray = {
        narrow: leafSpray(assets.leaves, "narrow"),
        broad: leafSpray(assets.leaves, "broad"),
      };
      textures.push(spray.narrow, spray.broad);
      const card = keep(new THREE.PlaneGeometry(1, 1, 4, 4));
      const pos = card.attributes.position;
      if (pos !== undefined) {
        for (let i = 0; i < pos.count; i += 1) {
          const x = pos.getX(i);
          const y = pos.getY(i);
          pos.setZ(i, (0.5 - Math.abs(x)) * 0.2 - (y + 0.5) * (y + 0.5) * 0.16);
        }
        card.computeVertexNormals();
      }
      const woods = new Map<Form, THREE.MeshStandardMaterial>();
      const foliages = new Map<Form, THREE.MeshStandardMaterial>();
      const woodOf = (form: Form, coloured: boolean): THREE.MeshStandardMaterial => {
        const known = woods.get(form);
        if (known?.vertexColors === coloured) return known;
        const m = own(
          new THREE.MeshStandardMaterial({
            map: assets.bark.map,
            normalMap: assets.bark.normal,
            color: new THREE.Color(form.bark)
              .lerp(new THREE.Color("#ffffff"), 0.55)
              .multiplyScalar(1.1),
            roughness: 1,
            vertexColors: coloured,
            clippingPlanes: clip,
          }),
        );
        woods.set(form, m);
        return m;
      };
      const leavesOf = (form: Form): THREE.MeshStandardMaterial => {
        const known = foliages.get(form);
        if (known !== undefined) return known;
        const m = own(
          new THREE.MeshStandardMaterial({
            map: spray[form.leafShape],
            // The species colour pulled toward a fresh leaf green, so the crowns read as green.
            color: new THREE.Color(form.leaf).lerp(new THREE.Color("#6cc83f"), 0.85),
            alphaTest: 0.5,
            side: THREE.DoubleSide,
            roughness: 0.78 - form.gloss * 0.38,
            emissive: new THREE.Color("#4fa82f").multiplyScalar(0.55),
            emissiveMap: spray[form.leafShape],
            clippingPlanes: clip,
          }),
        );
        foliages.set(form, m);
        return m;
      };
      const real = new THREE.Group();
      const tint = new THREE.Color();
      for (const s of o.stems) {
        const form = formOf(s.species);
        const seed = hashString(`${o.plotId}-${s.tag}-tree`);
        const built = buildTree(
          form,
          s.height,
          Math.max(s.dbh, 6),
          seed,
          s.kind === "tree" ? "full" : "low",
          () => 0,
          new THREE.Vector3(s.x, 0, s.z),
        );
        keep(built.wood);
        const holder = new THREE.Group();
        holder.position.set(s.x, 0, s.z);
        holder.add(new THREE.Mesh(built.wood, woodOf(form, "color" in built.wood.attributes)));
        if (built.leaves.length > 0) {
          const foliage = new THREE.InstancedMesh(card, leavesOf(form), built.leaves.length);
          const r = rng(seed + 1);
          built.leaves.forEach((m, i) => {
            foliage.setMatrixAt(i, m);
            const light = between(r, 1.0, 1.3);
            foliage.setColorAt(
              i,
              tint.setRGB(light * 0.95, light * between(r, 1.0, 1.1), light * 0.88),
            );
          });
          holder.add(foliage);
        }
        real.add(holder);
      }
      scene.remove(simple);
      scene.add(real);
      render();
    })
    .catch(() => {
      // Without the textures the plain stems stay, which carry the same measured values.
    });

  return {
    reset() {
      moved = false;
      frame();
      render();
    },
    dispose() {
      gone = true;
      resize.disconnect();
      controls.removeEventListener("change", render);
      controls.removeEventListener("start", turned);
      controls.dispose();
      for (const g of geometries) g.dispose();
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
