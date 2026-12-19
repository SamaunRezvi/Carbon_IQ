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
  /** Extra branches, tapered leaf blades and low cover along the site boundary. */
  readonly foreground?: boolean;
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
    const broad = key === "grove-broad" || key === "grove-narrow";
    if (broad) fadeEdgeOn(shader);
    // Light through the underside of thin foliage. Use the actual folded
    // surface normals for fronds, radial crown normals for groups of leaves.
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      #if NUM_DIR_LIGHTS > 0
        vec3 sunDir=directionalLights[0].direction;
        float through=max(dot(-normal,sunDir),0.0);
        float forward=pow(max(dot(-normalize(vViewPosition),sunDir),0.0),3.0);
        outgoingLight+=diffuseColor.rgb*vec3(1.06,0.98,0.44)*(0.14+through*(0.5+forward*0.55));
      #endif
      #include <opaque_fragment>`,
    );
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\nattribute vec3 aCrown;\n${shader.vertexShader}`
      .replace(
        "#include <beginnormal_vertex>",
        broad
          ? `vec3 outward = normalize((instanceMatrix*vec4(position,1.0)).xyz - aCrown + vec3(0.0, 0.56, 0.0));
        vec3 objectNormal = normalize(mix(normalize(transpose(mat3(instanceMatrix)) * outward), normal, 0.14));`
          : "#include <beginnormal_vertex>",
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
        float flex=${broad ? "reach" : "uv.x*uv.x"};
        float flutter=sin(3.3*uTime+mvPosition.x*3.1+mvPosition.z*2.7);
        mvPosition.xz += vec2(0.084, 0.047) * sway * flex;
        mvPosition.y += (0.044*sway+0.032*flutter)*flex;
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
  // Layer sprays of paired leaves down small twigs. The sparse tips keep a
  // broken silhouette as mipmapping reduces the interior into darker masses.
  const count = narrow < 0.6 ? 105 : 74;
  for (let i = 0; i < count; i += 1) {
    // Inner leaves first, so the outer ones lie over them.
    const t = i / count;
    const a = between(r, 0, Math.PI * 2);
    const d = (0.14 + 0.86 * Math.sqrt(t)) * between(r, 133, 197) * k;
    const x = size / 2 + Math.cos(a) * d,
      y = size / 2 + Math.sin(a) * d * 0.86;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(a + Math.PI / 2 + between(r, -0.52, 0.52));
    ctx.strokeStyle = "#574326";
    ctx.lineWidth = 2 * k;
    ctx.beginPath();
    ctx.moveTo(0, 105 * k);
    ctx.quadraticCurveTo(8 * k, 62 * k, 0, 0);
    ctx.stroke();
    for (let j = 0; j < 10; j++) {
      const [bx, by, bw, bh] = LEAF_BOXES[Math.floor(r() * LEAF_BOXES.length)] ?? [
        17, 21, 131, 400,
      ];
      const len = between(r, 42, 73) * k;
      const width = ((len * bw) / bh) * narrow * 1.28;
      ctx.save();
      ctx.translate(0, j * 10 * k);
      ctx.rotate(j === 0 ? 0 : (j % 2 ? 1 : -1) * between(r, 0.48, 1.36));
      ctx.drawImage(sheet, bx, by, bw, bh, -width / 2, -len, width, len);
      ctx.restore();
    }
    ctx.restore();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A banana leaf: long, broad, a pale midrib and the edges torn into strips by the wind. */
function bananaLeaf(seed: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  const r = rng(seed);
  const mid = h / 2;
  for (let x = 12; x < w - 8; x += 1) {
    const t = (x - 12) / (w - 20);
    const half =
      58 * Math.pow(Math.max(0, Math.sin(Math.PI * t)), 0.54) * (0.96 + 0.027 * Math.sin(x * 0.24));
    // Tears run from the edge towards the midrib.

    for (const side of [-1, 1]) {
      const torn = r() < 0.029 ? between(r, 0.18, 0.84) : 1;
      const g = Math.round(
        123 + between(r, -10, 12) + side * 8 + 9 * Math.sin(x * 0.075) + 6 * Math.cos(x * 1.25),
      );
      const gradient = ctx.createLinearGradient(0, mid, 0, mid + side * half);
      const tone = (f: number) =>
        `rgb(${String(Math.round(g * f * 0.7))},${String(Math.round(g * f))},${String(Math.round(g * 0.28))})`;
      gradient.addColorStop(0, tone(0.7));
      gradient.addColorStop(0.38, tone(1.05));
      gradient.addColorStop(1, tone(0.88));
      ctx.strokeStyle = gradient;
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.moveTo(x, mid);
      ctx.lineTo(x + 17, mid + side * half * torn);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = "rgb(190, 200, 130)";
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(4, mid);
  ctx.lineTo(w - 6, mid);
  ctx.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** A bent leaf card from its base along +x, broad and drooping, for banana leaves. */
function bananaGeometry(detailed: boolean): THREE.BufferGeometry {
  const g = new THREE.PlaneGeometry(1, 0.365, detailed ? 26 : 8, detailed ? 8 : 2);
  g.translate(0.5, 0, 0);
  g.rotateX(-Math.PI / 2);
  const p = g.attributes.position;
  if (p !== undefined) {
    for (let i = 0; i < p.count; i += 1) {
      const x = p.getX(i);
      const z = p.getZ(i);
      // Rises from the stem, then hangs, and folds a little along the midrib.
      p.setY(
        i,
        Math.sin(x * 2.25) * 0.33 -
          x * x * 0.57 -
          Math.abs(z) * (0.43 + 0.21 * Math.sin(x * 14)) +
          z * (0.31 * Math.sin(x * 8) + 0.13 * Math.sin(x * 46)),
      );
      p.setZ(i, z + 0.043 * x * x);
    }
  }
  g.computeVertexNormals();
  return g;
}

export function buildGrove(spots: readonly TreeSpot[], o: GroveOptions): Grove {
  const group = new THREE.Group();
  const disposables: Disposable[] = [];
  const r = rng(o.seed);
  const detail = o.foreground === true;
  const casts = detail || (!o.light && !o.far);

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
  const palmBark = paleBark.clone();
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
  const bananaLeafMaterial = card(bananaTexture, "#d8e4bf", "grove-banana");
  disposables.push(broadTexture, narrowTexture, frondTexture, bananaTexture);
  disposables.push(broadLeaf, narrowLeaf, palmLeaf, bananaLeafMaterial);

  const cardGeometry = new THREE.PlaneGeometry(1, 1, detail ? 4 : 1, detail ? 4 : 1);
  const crownPoints = cardGeometry.getAttribute("position");
  for (let i = 0; i < crownPoints.count; i++) {
    const x = crownPoints.getX(i),
      y = crownPoints.getY(i);
    crownPoints.setZ(i, 0.16 - 0.52 * (x * x + y * y) + 0.026 * Math.sin(12 * x + 9 * y));
  }
  cardGeometry.computeVertexNormals();
  const frondShape = frondGeometry();
  const bananaShape = bananaGeometry(detail && !o.light);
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
      const size = radius * between(r, 1.25, 1.72);
      facing
        .set(0, between(r, 0.15, 1), 0)
        .addScaledVector(out, between(r, 0.4, 1))
        .add(tilt.set(between(r, -0.5, 0.5), between(r, -0.2, 0.2), between(r, -0.5, 0.5)))
        .normalize();
      q.setFromUnitVectors(FACE, facing).multiply(
        roll.setFromAxisAngle(FACE, between(r, 0, Math.PI * 2)),
      );
      const light = (0.48 + 0.42 * d) * (0.74 + 0.4 * e);
      list.push({
        m: new THREE.Matrix4().compose(at, q, new THREE.Vector3(size, size, size)),
        crown: centre,
        c: tone.clone().multiplyScalar(light),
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
      const l = length * between(r, 0.72, 1.15);
      fq.multiply(
        new THREE.Quaternion().setFromAxisAngle(
          new THREE.Vector3(1, 0, 0),
          between(r, -0.42, 0.42),
        ),
      );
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
      const lumps = o.far ? 3 : (detail ? 7 : 4) + Math.floor(r() * 3);
      const per = Math.round((o.far ? 10 : detail ? (o.light ? 48 : 87) : 30) / lumps) + 2;
      tone.setRGB(between(r, 0.82, 1.05), between(r, 0.9, 1.1), between(r, 0.78, 0.95));
      for (let k = 0; k < lumps; k += 1) {
        const a = between(r, 0, Math.PI * 2);
        const out = k === 0 ? 0 : radius * between(r, 0.41, 0.91);
        const lr = radius * (k === 0 ? 0.64 : between(r, 0.36, 0.64));
        const centre = new THREE.Vector3(
          s.x + Math.cos(a) * out,
          s.y + h - radius * (k === 0 ? 0.65 : between(r, 0.67, 1.48)),
          s.z + Math.sin(a) * out,
        );
        if (detail) {
          const fork = trunkTop.clone().lerp(centre, 0.48);
          fork.x += Math.cos(a) * lr * 0.34;
          fork.z += Math.sin(a) * lr * 0.34;
          limb(wood.dark, trunkTop, fork, h * 0.014);
          limb(wood.dark, fork, centre, h * 0.008);
          for (const side of [-1, 1]) {
            const tip = centre
              .clone()
              .add(new THREE.Vector3(Math.cos(a + side) * lr, -lr * 0.32, Math.sin(a + side) * lr));
            limb(wood.dark, fork, tip, h * 0.005);
            sprays(leaves.broad, tip, lr * 0.52, 0.78, 4, tone);
          }
        } else if (!o.far) limb(wood.dark, trunkTop, centre, h * 0.014);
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
      const per = Math.round((o.far ? 7 : o.light ? 10 : 18) / lumps) + 1;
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
      fan(leaves.frond, top, o.far ? 6 : 14, between(r, 2.45, 3.2) * s.size, [-0.7, 0.55], tone);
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
        fan(
          leaves.banana,
          top,
          o.far ? 4 : 10,
          between(r, 1.7, 2.56) * s.size,
          [-0.32, 1.18],
          tone,
        );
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
