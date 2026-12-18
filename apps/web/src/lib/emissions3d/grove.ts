import * as THREE from "three";
import { fadeEdgeOn, shadeFoliage } from "../twin/coverage";
import { LEAF_BOXES } from "../twin/assets";
import { between, rng } from "../twin/random";
import { frond, frondGeometry } from "../twin/village";

/**
 * The trees of the Bangladesh plains, built from cards of photographed leaves: broad crowned
 * fruit and shade trees (mango, jackfruit, rain tree), tall planted timber (eucalyptus,
 * akashmoni), betel nut palms and banana clumps. Every tree is drawn, not mapped.
 */

export type TreeKind = "broad" | "tall" | "betel" | "banana";

export interface TreeSpot {
  readonly x: number;
  readonly y: number;
  readonly z: number;
  readonly kind: TreeKind;
  /** About 1; scales the whole tree. */
  readonly size: number;
}

export interface GroveOptions {
  readonly leaves: HTMLImageElement;
  readonly bark: { readonly map: THREE.Texture; readonly normal: THREE.Texture };
  readonly light: boolean;
  readonly seed: number;
  /** Seconds since the view started, for the wind. */
  readonly time: { value: number };
  /** Far trees get fewer leaf cards and cast no shadow. */
  readonly far: boolean;
}

export interface Grove {
  readonly group: THREE.Group;
  dispose(): void;
}

interface Disposable {
  dispose(): void;
}

const FACE = new THREE.Vector3(0, 0, 1);
const UP = new THREE.Vector3(0, 1, 0);

/**
 * Leaf cards lit as part of a rounded crown, cut cleanly at a distance, faded when edge-on, and
 * stirred by a light wind, more at the top of the crown than inside it.
 */
function foliage(material: THREE.MeshStandardMaterial, time: { value: number }, key: string): void {
  material.onBeforeCompile = (shader) => {
    shadeFoliage(shader);
    fadeEdgeOn(shader);
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\nattribute vec3 aCrown;\n${shader.vertexShader}`
      .replace(
        "#include <beginnormal_vertex>",
        `vec3 outward = normalize(instanceMatrix[3].xyz - aCrown + vec3(0.0, 0.35, 0.0));
        vec3 objectNormal = normalize(mix(normalize(transpose(mat3(instanceMatrix)) * outward), normal, 0.25));`,
      )
      .replace(
        "#include <project_vertex>",
        `vec4 mvPosition = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          mvPosition = instanceMatrix * mvPosition;
        #endif
        float swayAt = uTime * 1.05 + aCrown.x * 0.07 + aCrown.z * 0.05;
        float sway = sin(swayAt) * 0.6 + sin(swayAt * 2.3 + mvPosition.y * 0.8) * 0.4;
        float reach = clamp((mvPosition.y - aCrown.y) * 0.18 + 0.6, 0.1, 1.4);
        mvPosition.xz += vec2(0.08, 0.05) * sway * reach;
        mvPosition = modelViewMatrix * mvPosition;
        gl_Position = projectionMatrix * mvPosition;`,
      );
  };
  material.customProgramCacheKey = () => key;
}

/**
 * A clump of foliage on a clear card: a few hundred photographed leaves packed into a rounded
 * mass, darker towards its centre and underside where leaves shade each other. One card then
 * reads as a full part of a crown, as foliage cards do in game engines, instead of a thin spray.
 */
function clumpTexture(
  sheet: HTMLImageElement,
  narrow: number,
  seed: number,
  size: number,
): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = size;
  c.height = size;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  ctx.imageSmoothingQuality = "high";
  const r = rng(seed);
  const k = size / 512;
  // The leaf sheet at five brightnesses and three hues (young yellow-green, mature, old blue-green),
  // changed pixel by pixel so every browser draws it alike.
  const hues: readonly (readonly [number, number, number])[] = [
    [1.1, 1.06, 0.78],
    [1, 1, 1],
    [0.84, 0.97, 1.06],
  ];
  const shades = [0.4, 0.56, 0.71, 0.86, 1].map((b) =>
    hues.map(([hr, hg, hb]) => {
      const copy = document.createElement("canvas");
      copy.width = sheet.naturalWidth;
      copy.height = sheet.naturalHeight;
      const cc = copy.getContext("2d");
      if (cc === null) throw new Error("2D canvas is not available");
      cc.drawImage(sheet, 0, 0);
      const img = cc.getImageData(0, 0, copy.width, copy.height);
      for (let i = 0; i < img.data.length; i += 4) {
        img.data[i] = (img.data[i] ?? 0) * b * hr;
        img.data[i + 1] = (img.data[i + 1] ?? 0) * b * hg;
        img.data[i + 2] = (img.data[i + 2] ?? 0) * b * hb;
      }
      cc.putImageData(img, 0, 0);
      return copy;
    }),
  );
  const pick = (shade: number): HTMLCanvasElement | HTMLImageElement => {
    const row = shades[Math.max(0, Math.min(shades.length - 1, Math.floor(shade * shades.length)))];
    const hue = r();
    return row?.[hue < 0.25 ? 0 : hue < 0.8 ? 1 : 2] ?? sheet;
  };
  const leaf = (x: number, y: number, angle: number, length: number, shade: number): void => {
    const [bx, by, bw, bh] = LEAF_BOXES[Math.floor(r() * LEAF_BOXES.length)] ?? [0, 0, 1, 1];
    const width = (length * bw * narrow) / bh;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.drawImage(pick(shade), bx, by, bw, bh, -width / 2, -length, width, length);
    ctx.restore();
  };
  const mid = size / 2;
  // A shaded core of leaves deep in the clump.
  for (let i = 0; i < 170; i += 1) {
    const a = between(r, 0, Math.PI * 2);
    const d = Math.sqrt(r()) * 95 * k;
    leaf(
      mid + Math.cos(a) * d,
      mid + Math.sin(a) * d * 0.9,
      a + Math.PI / 2 + between(r, -1, 1),
      between(r, 30, 48) * k,
      between(r, 0.25, 0.55),
    );
  }
  // Sprigs: leaves grow along twigs that reach out from the middle, so a clump ends in ragged
  // tips with sky between them, not in a round edge.
  ctx.lineCap = "round";
  const sprigs = 15;
  for (let i = 0; i < sprigs; i += 1) {
    const a = ((i + between(r, -0.3, 0.3)) / sprigs) * Math.PI * 2;
    const reach = between(r, 150, 238) * k;
    const bend = between(r, -0.45, 0.45);
    const cx = mid + Math.cos(a + bend) * reach * 0.55;
    const cy = mid + Math.sin(a + bend) * reach * 0.5;
    const ex = mid + Math.cos(a) * reach;
    const ey = mid + Math.sin(a) * reach * 0.9;
    ctx.strokeStyle = `rgb(${String(Math.round(between(r, 58, 80)))},${String(Math.round(between(r, 47, 60)))},${String(Math.round(between(r, 34, 44)))})`;
    ctx.lineWidth = between(r, 2, 3.6) * k;
    ctx.beginPath();
    ctx.moveTo(mid, mid);
    ctx.quadraticCurveTo(cx, cy, ex, ey);
    ctx.stroke();
    const leaves = 30;
    for (let j = 0; j < leaves; j += 1) {
      const u = 0.28 + (0.74 * j) / leaves + between(r, -0.02, 0.02);
      const v = 1 - u;
      const x = v * v * mid + 2 * v * u * cx + u * u * ex;
      const y = v * v * mid + 2 * v * u * cy + u * u * ey;
      const dx = 2 * v * (cx - mid) + 2 * u * (ex - cx);
      const dy = 2 * v * (cy - mid) + 2 * u * (ey - cy);
      const along = Math.atan2(dy, dx) + Math.PI / 2;
      const side = j % 2 === 0 ? 1 : -1;
      // Leaves on the upper side of a sprig catch more light than those hanging below it.
      const up = Math.sin(a) > 0 ? 0.82 : 1;
      leaf(
        x,
        y,
        along + side * between(r, 0.45, 1.15),
        between(r, 30, 50) * k * (0.8 + 0.3 * u),
        (0.5 + 0.5 * u) * up * between(r, 0.82, 1.12),
      );
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/**
 * A banana leaf: a long blade, paler along the midrib, with fine parallel veins running out to
 * the edge, the edge dried brown in places and torn into strips by the wind.
 */
function bananaLeaf(seed: number): THREE.CanvasTexture {
  const w = 1024;
  const h = 256;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  const r = rng(seed);
  const mid = h / 2;
  const x0 = 16;
  const x1 = w - 10;
  const half = (x: number): number => {
    const t = (x - x0) / (x1 - x0);
    return h * 0.46 * Math.sin(Math.PI * Math.min(1, 0.06 + t * 0.96)) ** 0.75;
  };
  // The blade.
  ctx.beginPath();
  ctx.moveTo(x0, mid);
  for (let x = x0; x <= x1; x += 4) ctx.lineTo(x, mid - half(x));
  for (let x = x1; x >= x0; x -= 4) ctx.lineTo(x, mid + half(x));
  ctx.closePath();
  const across = ctx.createLinearGradient(0, 0, 0, h);
  across.addColorStop(0, "rgb(52, 92, 30)");
  across.addColorStop(0.42, "rgb(88, 138, 48)");
  across.addColorStop(0.5, "rgb(104, 150, 58)");
  across.addColorStop(0.58, "rgb(82, 130, 44)");
  across.addColorStop(1, "rgb(46, 84, 28)");
  ctx.fillStyle = across;
  ctx.fill();
  ctx.save();
  ctx.clip();
  // Patches of lighter and darker green, as on a real leaf in the sun.
  for (let i = 0; i < 70; i += 1) {
    const x = between(r, x0, x1);
    const y = between(r, 0, h);
    const g = ctx.createRadialGradient(x, y, 0, x, y, between(r, 20, 70));
    const tint = r() < 0.5 ? "rgba(150, 180, 70, 0.16)" : "rgba(25, 50, 15, 0.18)";
    g.addColorStop(0, tint);
    g.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  }
  // Fine parallel veins, slanting forward from the midrib to the edge.
  for (let x = x0; x < x1 + 60; x += 3) {
    ctx.strokeStyle = r() < 0.5 ? "rgba(20, 45, 12, 0.22)" : "rgba(160, 190, 90, 0.14)";
    ctx.lineWidth = r() < 0.15 ? 1.6 : 0.9;
    for (const side of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(x, mid);
      ctx.lineTo(x + 46, mid + side * h * 0.5);
      ctx.stroke();
    }
  }
  // The edge dries first.
  ctx.lineWidth = 7;
  for (const side of [-1, 1]) {
    let x = x0;
    while (x < x1) {
      const run = between(r, 30, 160);
      if (r() < 0.45) {
        ctx.strokeStyle = `rgba(${String(Math.round(between(r, 120, 160)))}, ${String(Math.round(between(r, 95, 120)))}, 50, 0.85)`;
        ctx.beginPath();
        for (let xx = x; xx < Math.min(x1, x + run); xx += 4) {
          const y = mid + side * (half(xx) - 2);
          if (xx === x) ctx.moveTo(xx, y);
          else ctx.lineTo(xx, y);
        }
        ctx.stroke();
      }
      x += run;
    }
  }
  ctx.restore();
  // Tears: narrow cuts from the edge towards the midrib, cleared to transparent.
  ctx.globalCompositeOperation = "destination-out";
  ctx.lineCap = "round";
  for (let x = x0 + 60; x < x1 - 20; x += between(r, 18, 60)) {
    for (const side of [-1, 1]) {
      if (r() < 0.45) continue;
      const deep = half(x) * between(r, 0.35, 0.95);
      ctx.lineWidth = between(r, 1.5, 3.5);
      ctx.beginPath();
      ctx.moveTo(x + 30, mid + side * (half(x) + 4));
      ctx.lineTo(x + 30 - deep * 0.55, mid + side * (half(x) - deep));
      ctx.stroke();
    }
  }
  ctx.globalCompositeOperation = "source-over";
  // The midrib, thick at the stem and thinning to the tip.
  ctx.fillStyle = "rgb(196, 204, 128)";
  ctx.beginPath();
  ctx.moveTo(4, mid - 7);
  ctx.lineTo(x1, mid - 1);
  ctx.lineTo(x1, mid + 1);
  ctx.lineTo(4, mid + 7);
  ctx.closePath();
  ctx.fill();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A bent leaf card from its base along +x, broad and drooping, for banana leaves. */
function bananaGeometry(): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 0.3, 10, 2);
  g.translate(0.5, 0, 0);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  if (p !== undefined) {
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      const z = p.getZ(i);
      // Rises from the stem, then hangs, and folds a little along the midrib.
      p.setY(i, Math.sin(x * 1.9) * 0.3 - x * x * 0.42 - Math.abs(z) * 0.35);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function buildGrove(spots: readonly TreeSpot[], o: GroveOptions): Grove {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const r = rng(o.seed);
  const casts = !o.light && !o.far;

  const barkMap = o.bark.map.clone();
  barkMap.repeat.set(1, 3);
  barkMap.needsUpdate = true;
  const barkNormal = o.bark.normal.clone();
  barkNormal.repeat.set(1, 3);
  barkNormal.needsUpdate = true;
  const bark = new THREE.MeshStandardMaterial({
    map: barkMap,
    normalMap: barkNormal,
    color: "#8f8270",
    roughness: 1,
  });
  const paleBark = bark.clone();
  paleBark.color = new THREE.Color("#d2cabd");
  const palmBark = new THREE.MeshStandardMaterial({ color: "#8a8172", roughness: 1 });
  const bananaStem = new THREE.MeshStandardMaterial({
    color: "#b1b865",
    map: barkMap,
    normalMap: barkNormal,
    roughness: 0.8,
  });
  disposables.push(barkMap, barkNormal, bark, paleBark, palmBark, bananaStem);

  const broadTexture = clumpTexture(o.leaves, 0.85, o.seed + 1, o.far ? 256 : 512);
  const narrowTexture = clumpTexture(o.leaves, 0.4, o.seed + 2, o.far ? 256 : 512);
  const card = (map: THREE.Texture, colour: string, key: string): THREE.MeshStandardMaterial => {
    const m = new THREE.MeshStandardMaterial({
      map,
      color: colour,
      alphaTest: 0.31,
      alphaToCoverage: true,
      side: THREE.DoubleSide,
      roughness: 0.78,
      envMapIntensity: 0.52,
      emissive: new THREE.Color("#4f6a35").multiplyScalar(0.18),
      emissiveMap: map,
    });
    foliage(m, o.time, key);
    return m;
  };
  const broadLeaf = card(broadTexture, "#e1e3a5", "grove-broad");
  const narrowLeaf = card(narrowTexture, "#b4c2a2", "grove-narrow");
  const frondTexture = frond(o.seed + 3);
  const palmLeaf = card(frondTexture, "#d6dfbc", "grove-frond");
  const bananaTexture = bananaLeaf(o.seed + 5);
  const bananaLeafMaterial = card(bananaTexture, "#eef2e2", "grove-banana");
  disposables.push(broadTexture, narrowTexture, frondTexture, bananaTexture);
  disposables.push(broadLeaf, narrowLeaf, palmLeaf, bananaLeafMaterial);

  const cardGeometry = new THREE.PlaneGeometry(1, 1);
  const frondShape = frondGeometry();
  const bananaShape = bananaGeometry();
  const stem = new THREE.CylinderGeometry(0.55, 1, 1, o.far ? 5 : 8, 1, true);
  stem.translate(0, 0.5, 0);
  disposables.push(stem);

  interface Placed {
    readonly m: THREE.Matrix4;
    readonly crown: THREE.Vector3;
    readonly c: THREE.Color;
  }
  const leaves: Record<"broad" | "narrow" | "frond" | "banana", Placed[]> = {
    broad: [],
    narrow: [],
    frond: [],
    banana: [],
  };
  const wood: Record<"dark" | "pale" | "palm" | "banana", THREE.Matrix4[]> = {
    dark: [],
    pale: [],
    palm: [],
    banana: [],
  };

  const q = new THREE.Quaternion();
  const roll = new THREE.Quaternion();
  const facing = new THREE.Vector3();
  const tilt = new THREE.Vector3();

  /** A stem or limb from a to b, tapering to its top. */
  const limb = (
    list: THREE.Matrix4[],
    a: THREE.Vector3,
    b: THREE.Vector3,
    radius: number,
  ): void => {
    const dir = b.clone().sub(a);
    const length = dir.length();
    if (length < 0.01) return;
    q.setFromUnitVectors(UP, dir.normalize());
    list.push(new THREE.Matrix4().compose(a, q, new THREE.Vector3(radius, length, radius)));
  };

  /** Leaf cards spread over a crown lump, most near its surface where the light is. */
  const sprays = (
    list: Placed[],
    centre: THREE.Vector3,
    radius: number,
    flat: number,
    count: number,
    tone: THREE.Color,
    scale = 1,
  ): void => {
    for (let k = 0; k < count; k += 1) {
      const a = between(r, 0, Math.PI * 2);
      const e = between(r, -0.65, 1);
      const d = Math.pow(r(), 0.3);
      const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
      const side = Math.sqrt(1 - e * e * 0.6);
      const at = new THREE.Vector3(
        centre.x + out.x * radius * d * side,
        centre.y + e * radius * flat * d,
        centre.z + out.z * radius * d * side,
      );
      const size = radius * between(r, 0.46, 0.72) * scale;
      facing
        .set(0, between(r, 0.15, 1), 0)
        .addScaledVector(out, between(r, 0.4, 1))
        .add(tilt.set(between(r, -0.5, 0.5), between(r, -0.2, 0.2), between(r, -0.5, 0.5)))
        .normalize();
      q.setFromUnitVectors(FACE, facing).multiply(
        roll.setFromAxisAngle(FACE, between(r, 0, Math.PI * 2)),
      );
      // Leaves inside the crown sit in the shade of the outer ones.
      const light = (0.38 + 0.62 * d * d) * (0.72 + 0.28 * ((e + 0.65) / 1.65));
      list.push({
        m: new THREE.Matrix4().compose(at, q, new THREE.Vector3(size, size, size)),
        crown: centre,
        c: tone
          .clone()
          .multiplyScalar(light * between(r, 0.9, 1.08))
          .offsetHSL(between(r, -0.015, 0.015), 0, 0),
      });
    }
  };

  /** Fronds or banana leaves fanned from one point. */
  const fan = (
    list: Placed[],
    top: THREE.Vector3,
    count: number,
    length: number,
    rise: readonly [number, number],
    tone: THREE.Color,
  ): void => {
    for (let k = 0; k < count; k += 1) {
      const yaw = (k / count) * Math.PI * 2 + between(r, -0.25, 0.25);
      const pitch = between(r, rise[0], rise[1]);
      const fq = new THREE.Quaternion()
        .setFromAxisAngle(UP, yaw)
        .multiply(new THREE.Quaternion().setFromAxisAngle(FACE, pitch));
      const l = length * between(r, 0.85, 1.1);
      list.push({
        m: new THREE.Matrix4().compose(top, fq, new THREE.Vector3(l, l, l)),
        crown: top.clone().setY(top.y - 0.6),
        c: tone.clone().multiplyScalar(between(r, 0.78, 1.05)),
      });
    }
  };

  const tone = new THREE.Color();
  for (const s of spots) {
    const base = new THREE.Vector3(s.x, s.y - 0.15, s.z);
    if (s.kind === "broad") {
      // Mango, jackfruit and rain tree: a short trunk and a wide, lumpy dome.
      const h = between(r, 8, 14) * s.size;
      const radius = h * between(r, 0.34, 0.46);
      const trunkTop = new THREE.Vector3(
        s.x + between(r, -0.4, 0.4),
        s.y + h * between(r, 0.3, 0.4),
        s.z + between(r, -0.4, 0.4),
      );
      limb(wood.dark, base, trunkTop, h * 0.028);
      const lumps = o.far ? 2 : 3 + Math.floor(r() * 3);
      const per = Math.round((o.far ? 18 : o.light ? 70 : 210) / lumps) + 3;
      tone.setRGB(between(r, 0.82, 1.05), between(r, 0.9, 1.1), between(r, 0.78, 0.95));
      for (let k = 0; k < lumps; k += 1) {
        const a = between(r, 0, Math.PI * 2);
        const out = k === 0 ? 0 : radius * between(r, 0.4, 0.7);
        const lr = radius * (k === 0 ? 0.75 : between(r, 0.5, 0.68));
        const centre = new THREE.Vector3(
          s.x + Math.cos(a) * out,
          s.y + h - radius * (k === 0 ? 0.75 : between(r, 0.7, 1.1)),
          s.z + Math.sin(a) * out,
        );
        if (!o.far) {
          if (k > 0) limb(wood.dark, trunkTop, centre, h * 0.014);
          // Smaller boughs fork from each limb into the crown, seen through gaps in the leaves.
          for (let b = 0; b < 3; b += 1) {
            const ba = between(r, 0, Math.PI * 2);
            const tip = new THREE.Vector3(
              centre.x + Math.cos(ba) * lr * 0.75,
              centre.y + between(r, -0.2, 0.45) * lr,
              centre.z + Math.sin(ba) * lr * 0.75,
            );
            const from = k > 0 ? trunkTop.clone().lerp(centre, 0.55) : trunkTop;
            limb(wood.dark, from, tip, h * 0.007);
          }
        }
        sprays(leaves.broad, centre, lr, 0.72, per, tone);
      }
    } else if (s.kind === "tall") {
      // Eucalyptus and akashmoni planted along roads and round homesteads: a long straight stem
      // and a thin, high crown of narrow leaves.
      const h = between(r, 14, 22) * s.size;
      const top = new THREE.Vector3(
        s.x + between(r, -0.5, 0.5),
        s.y + h,
        s.z + between(r, -0.5, 0.5),
      );
      limb(r() < 0.6 ? wood.pale : wood.dark, base, top, h * 0.012);
      const lumps = o.far ? 3 : 5;
      const per = Math.round((o.far ? 12 : o.light ? 36 : 100) / lumps) + 2;
      tone.setRGB(between(r, 0.82, 0.98), between(r, 0.9, 1.04), between(r, 0.85, 0.98));
      for (let k = 0; k < lumps; k += 1) {
        const t = (k + 0.5) / lumps;
        const centre = new THREE.Vector3(
          s.x + between(r, -1.4, 1.4) * s.size,
          s.y + h * (0.55 + t * 0.4),
          s.z + between(r, -1.4, 1.4) * s.size,
        );
        const lr = h * between(r, 0.12, 0.17) * (1.2 - t * 0.45);
        if (!o.far) {
          limb(wood.pale, new THREE.Vector3(top.x, centre.y - lr, top.z), centre, h * 0.004);
        }
        sprays(leaves.narrow, centre, lr, 1, per, tone);
      }
    } else if (s.kind === "betel") {
      // Betel nut palm: the slimmest, straightest stem in the homestead and a small crown.
      const h = between(r, 10, 16) * s.size;
      const lean = new THREE.Vector3(between(r, -0.04, 0.04), 1, between(r, -0.04, 0.04));
      const top = base.clone().addScaledVector(lean.normalize(), h);
      limb(wood.palm, base, top, 0.11);
      tone.setRGB(1, 1, 0.95);
      fan(leaves.frond, top, o.far ? 5 : 8, between(r, 2.2, 2.8) * s.size, [-0.7, 0.55], tone);
    } else {
      // A banana clump: several soft stems, each with a few broad, torn leaves.
      const stems = o.far ? 2 : 3 + Math.floor(r() * 3);
      for (let k = 0; k < stems; k += 1) {
        const a = between(r, 0, Math.PI * 2);
        const d = k === 0 ? 0 : between(r, 0.5, 1.2);
        const h = between(r, 2, 3.6) * s.size * (k === 0 ? 1 : 0.8);
        const foot = new THREE.Vector3(s.x + Math.cos(a) * d, s.y - 0.16, s.z + Math.sin(a) * d);
        const top = foot
          .clone()
          .add(new THREE.Vector3(between(r, -0.2, 0.2), h, between(r, -0.2, 0.2)));
        limb(wood.banana, foot, top, 0.094);
        tone.setRGB(between(r, 0.9, 1.05), 1, 0.9);
        fan(leaves.banana, top, o.far ? 4 : 7, between(r, 1.8, 2.6) * s.size, [-0.2, 0.9], tone);
        if (!o.far) {
          // An old leaf, dried brown, hangs down along the stem.
          tone.setRGB(between(r, 1.25, 1.45), between(r, 0.8, 0.95), between(r, 0.3, 0.42));
          fan(leaves.banana, top, 1, between(r, 1.4, 2) * s.size, [-1.5, -1.15], tone);
        }
      }
    }
  }

  const stems = (list: THREE.Matrix4[], material: THREE.Material): void => {
    if (list.length === 0) return;
    const mesh = new THREE.InstancedMesh(stem, material, list.length);
    list.forEach((m, i) => {
      mesh.setMatrixAt(i, m);
    });
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(mesh);
  };
  stems(wood.dark, bark);
  stems(wood.pale, paleBark);
  stems(wood.palm, palmBark);
  stems(wood.banana, bananaStem);

  const cards = (
    list: Placed[],
    geometry: THREE.BufferGeometry,
    material: THREE.Material,
  ): void => {
    if (list.length === 0) {
      geometry.dispose();
      return;
    }
    const g = geometry === cardGeometry ? geometry.clone() : geometry;
    const crowns = new Float32Array(list.length * 3);
    const mesh = new THREE.InstancedMesh(g, material, list.length);
    list.forEach((p, i) => {
      mesh.setMatrixAt(i, p.m);
      mesh.setColorAt(i, p.c);
      crowns.set([p.crown.x, p.crown.y, p.crown.z], i * 3);
    });
    g.setAttribute("aCrown", new THREE.InstancedBufferAttribute(crowns, 3));
    mesh.castShadow = casts;
    mesh.receiveShadow = true;
    group.add(mesh);
    disposables.push(mesh, g);
  };
  cards(leaves.broad, cardGeometry, broadLeaf);
  cards(leaves.narrow, cardGeometry, narrowLeaf);
  cards(leaves.frond, frondShape, palmLeaf);
  cards(leaves.banana, bananaShape, bananaLeafMaterial);
  cardGeometry.dispose();

  return {
    group,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
