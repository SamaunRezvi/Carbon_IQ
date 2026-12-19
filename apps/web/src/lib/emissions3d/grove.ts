import * as THREE from "three";
import { fadeEdgeOn, shadeFoliage } from "../twin/coverage";
import { between, rng } from "../twin/random";
import { frond, frondGeometry } from "../twin/village";
import { buildTrees } from "./trees";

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
  /** Ground areas, such as a pump house, that no frond or banana leaf may reach into. */
  readonly avoid?: readonly {
    readonly minX: number;
    readonly maxX: number;
    readonly minZ: number;
    readonly maxZ: number;
  }[];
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
    // Whole trees merged into one geometry carry each card's facing as an attribute, since the
    // instance matrix then turns the tree, not the card.
    const tree = key.startsWith("grove-tree");
    const broad = tree || key === "grove-broad" || key === "grove-narrow";
    if (tree) {
      shader.vertexShader =
        `attribute vec3 aFace;\nvarying vec3 vCardFace;\n${shader.vertexShader}`.replace(
          "#include <uv_vertex>",
          `#include <uv_vertex>
        vCardFace = normalize(mat3(modelViewMatrix) * mat3(instanceMatrix) * aFace);`,
        );
      shader.fragmentShader = `varying vec3 vCardFace;\n${shader.fragmentShader}`.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        diffuseColor.a *= smoothstep(0.04, 0.24, abs(dot(normalize(vCardFace), normalize(vViewPosition))));`,
      );
    } else if (broad) fadeEdgeOn(shader);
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
  const frondTexture = frond(o.seed + 3);
  const palmLeaf = card(frondTexture, "#d6dfbc", "grove-frond");
  const bananaTexture = bananaLeaf(o.seed + 5);
  const bananaLeafMaterial = card(bananaTexture, "#d8e4bf", "grove-banana");
  disposables.push(frondTexture, bananaTexture);
  disposables.push(palmLeaf, bananaLeafMaterial);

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
  const leaves: Record<"frond" | "banana", Placed[]> = {
    frond: [],
    banana: [],
  };
  const wood: Record<"palm" | "banana", THREE.Matrix4[]> = {
    palm: [],
    banana: [],
  };

  const q = new THREE.Quaternion();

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
      const dir = new THREE.Vector3(1, 0, 0).applyQuaternion(fq);
      const blocked = [0.3, 0.65, 1].some((t) => {
        const x = top.x + dir.x * l * t;
        const z = top.z + dir.z * l * t;
        return (o.avoid ?? []).some((b) => x > b.minX && x < b.maxX && z > b.minZ && z < b.maxZ);
      });
      if (blocked) continue;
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
    if (s.kind === "broad" || s.kind === "tall") {
      continue;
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

  for (const kind of ["broad", "tall"] as const) {
    const trees = buildTrees(
      kind,
      spots.filter((s) => s.kind === kind),
      {
        leaves: o.leaves,
        bark: o.bark,
        light: o.light,
        far: o.far,
        seed: o.seed,
        casts,
        detail: detail && !o.light ? "full" : "low",
        shade: (m, key) => {
          foliage(m, o.time, key);
        },
      },
    );
    group.add(trees.group);
    disposables.push(trees);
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
    const g = geometry;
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
  cards(leaves.frond, frondShape, palmLeaf);
  cards(leaves.banana, bananaShape, bananaLeafMaterial);

  return {
    group,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
