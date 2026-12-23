import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { Water } from "three/examples/jsm/objects/Water.js";
import { type Assets, SKY_SUN } from "./assets";
import { spacingFor, TREE_COUNTS } from "./density";
import { createExplorer, type Drive } from "./explorer";
import {
  addClouds,
  addTranslucency,
  createLife,
  createPlainPost,
  createPost,
  type Weather,
} from "./atmosphere";
import { boats } from "./boats";
import { fauna } from "./fauna";
import { hills } from "./hills";
import { lookOf } from "./look";
import { machans } from "./machan";
import { fbm } from "./noise";
import { nipaStands } from "./nipa";
import { between, hashString, rng } from "./random";
import { COVER, mapGround } from "./map-terrain";
import type { SiteMap } from "./site-map";
import { formOf } from "./species";
import { forestBand, groundLayer } from "./surroundings";
import { fadeEdgeOn, shadeFoliage } from "./coverage";
import { fallenLeaf, leafSpray, pole, waterNormals } from "./textures";
import { buildTree } from "./tree";
import { buildVillage } from "./village";
import { treeBiomass } from "../biomass";
import { BREAST_HEIGHT } from "../breast-height";
import { EVIDENCE_BACKGROUND, MIN_DRAWN_DIAMETER, heightColour } from "./evidence";
import { BLOCK_WALL_DEPTH, type Stratum, blockHalfWidth, wallBands } from "./ground-block";
import { standSpot } from "./field-walk";

export interface TwinTree {
  readonly species: string;
  readonly dbh: number;
  readonly height: number;
}

export type View = "aerial" | "ground" | "top" | "walk" | "fly";

/** Parts of the scene that can be switched on and off. */
export type Layer = "boundary" | "labels" | "context" | "biomass" | "surroundings";

export type PlantKind = "tree" | "sapling" | "context";

export interface Picked {
  readonly kind: PlantKind;
  /** Position in the plot's own list of trees or saplings, from 0. */
  readonly index: number;
  readonly name: string;
  readonly tree: TwinTree;
}

export interface FrameState {
  /** Where north is on screen, clockwise from straight up, in radians. */
  readonly north: number;
  /** Ground distance one screen pixel covers at the point the camera looks at. */
  readonly metresPerPixel: number;
  /** Screen position of the selected plant's tag, or null when nothing is selected or in view. */
  readonly tag: { readonly x: number; readonly y: number } | null;
  /**
   * On foot: metres from the plot centre, the radius of the drawn plot rope, and metres to the
   * bark of the selected plant (null with nothing selected). Null when not walking.
   */
  readonly onFoot: {
    readonly fromCentre: number;
    readonly rope: number;
    readonly toSelected: number | null;
  } | null;
}

export interface TwinOptions {
  readonly plotId: string;
  /** Seeds the drawn terrain, so plots of one site share a creek pattern. */
  readonly site: string;
  readonly trees: readonly TwinTree[];
  readonly saplings: readonly TwinTree[];
  /** Trees measured in other subplots of the same site, drawn around the plot for context. */
  readonly context: readonly TwinTree[];
  readonly position: string | null;
  /** The map of the site, when there is one, and where the plot is on it as [lon, lat]. */
  readonly map: SiteMap | null;
  readonly location: readonly [number, number] | null;
  readonly onHover: (picked: Picked | null) => void;
  readonly onSelect: (picked: Picked | null) => void;
  readonly onFrame: (state: FrameState) => void;
  readonly reducedMotion: boolean;
  /** Lighter settings for phones and small laptops. */
  readonly light: boolean;
  readonly assets: Assets;
  /** Puts the words drawn inside the scene into the reader's language; English when left out. */
  readonly say?: (english: string, values: Record<string, number>) => string;
}

/** One camera move of the plot story. */
export type Shot =
  | { readonly kind: "establish" }
  | { readonly kind: "approach" }
  | { readonly kind: "tree"; readonly index: number }
  | { readonly kind: "canopy" }
  | { readonly kind: "rise" }
  | { readonly kind: "orbit" };

export interface Twin {
  /** Move the camera along one shot of the story over the given seconds. */
  shoot(shot: Shot, seconds: number): void;
  /** Hand the camera to the story (true) or back to the viewer (false). */
  setCinema(on: boolean): void;
  setLayer(layer: Layer, on: boolean): void;
  /**
   * Evidence view: decoration off, each measured stem of the plot drawn plainly at its recorded
   * height and diameter and coloured by height. Positions stay as drawn.
   */
  setEvidence(on: boolean): void;
  /**
   * Ground block: the scene cut to a square round the plot, its walls showing the plot's soil
   * layers to 1 m, drawn deeper as in the cross-section. Off in the evidence view.
   */
  setBlock(on: boolean, strata: readonly Stratum[]): void;
  /** The current view as a PNG data URL. */
  capture(): string;
  /** Movement from the on-screen pad in walk and fly views. */
  drive(input: Partial<Drive>): void;
  view(name: View): void;
  /** Select a plant of this plot and bring the camera to it; on foot, walk up to its stem. */
  locate(kind: "tree" | "sapling", index: number): void;
  clearSelection(): void;
  /** Move the camera closer (below 1) or further (above 1). */
  zoom(factor: number): void;
  dispose(): void;
}

const SPACING = 3.2;
/** How far from the plot a visitor may go, in metres: the edge of the drawn forest. */
const ROAM = 240;

interface Terrain {
  readonly at: (x: number, z: number) => number;
  /** Direction of the sea from the plot centre, as an angle in the ground plane. */
  readonly seaward: number;
  /** Direction of north, as an angle in the ground plane. */
  readonly north: number;
  /** Satellite colour of the ground, linear RGB, when the site has a map. */
  readonly colour?: (x: number, z: number, out: [number, number, number]) => void;
  /** Canopy height seen from afar, when the site has a map. */
  readonly canopy?: (x: number, z: number) => number;
  /** Share of the ground under a stand of trees, 0 to 1, when the site has a map. */
  readonly forest?: (x: number, z: number) => number;
  /** Land cover class under a point, when the site has a map. */
  readonly cover?: (x: number, z: number) => number;
  /** Share of the ground that the map shows as open water, 0 to 1, when the site has a map. */
  readonly water?: (x: number, z: number) => number;
  /** Where mangroves can stand: on mud above the water, not on the embankment or the fields. */
  readonly grows: (x: number, z: number) => boolean;
  /** How far a point is into grass cover (embankment and fields), 0 to 1, for the ground colour. */
  readonly grass: (x: number, z: number) => number;
}

const smooth = (a: number, b: number, v: number): number => THREE.MathUtils.smoothstep(v, a, b);

/**
 * The ground around the plot, drawn from the recorded tidal position; the survey has no terrain.
 * Heights are metres above the water line. Seaside: the plot is the forest edge, with bare mud
 * and then open water a few metres beyond it. Middle: inside the forest, a tidal creek behind
 * the plot and the sea far off. Landward: higher, drier ground with the embankment behind the
 * plot and fields beyond it. The defining feature lies beyond the plot as seen from the drone.
 */
function makeTerrain(site: string, position: string | null, ring: number, facing: number): Terrain {
  const r = rng(hashString(`${site}-terrain`));
  const kind = position === "Seaside" || position === "Landward" ? position : "Middle";
  const turn = between(r, -0.35, 0.35);
  // Seaside and middle look out to sea past the plot; landward looks inland at the embankment.
  const seaward = (kind === "Landward" ? facing : facing + Math.PI) + turn;
  const sx = Math.cos(seaward);
  const sz = Math.sin(seaward);
  const phase = between(r, 0, Math.PI * 2);
  const wave = between(r, 0.035, 0.06);
  const ox = between(r, 0, 60);
  const oz = between(r, 0, 60);

  const plot = plotLevelOf(kind);
  const relief = kind === "Seaside" ? 0.1 : kind === "Middle" ? 0.18 : 0.24;
  // Distance from the plot centre to the shore of open water, along the seaward direction.
  const shore = kind === "Seaside" ? ring + 7 : kind === "Middle" ? ring + 95 : ring + 230;
  const edge = kind === "Seaside" ? ring + 2.5 : Infinity;
  const creek =
    kind === "Seaside" ? null : { at: ring + (kind === "Middle" ? 14 : 38), width: 3.2 };
  const bank = kind === "Landward" ? ring + 16 : null;
  const bend = kind === "Seaside" ? 2.5 : 6;

  const frame = (x: number, z: number): { along: number; across: number } => {
    const along = x * sx + z * sz;
    const across = z * sx - x * sz;
    return { along: along - Math.sin(across * wave + phase) * bend, across };
  };
  // The embankment: foot, slope, a flat crest and the field level behind it, in metres inland.
  const embankment = (inland: number): number => {
    if (bank === null) return 0;
    const up = smooth(bank, bank + 4, inland) * 2.3;
    const down = smooth(bank + 10, bank + 14, inland) * 1.6;
    return up - down;
  };

  const at = (x: number, z: number): number => {
    const { along } = frame(x, z);
    const rolling = (fbm(x * 0.035 + ox, z * 0.035 + oz, 4, 1) - 0.5) * relief;
    const ripple = (fbm(x * 0.25, z * 0.25, 2, 4) - 0.5) * 0.08;
    // Mud slopes gently towards the sea, then drops away under the water at the shore.
    let y = plot + rolling + ripple - Math.max(0, along) * 0.002;
    const sea = smooth(shore - 6, shore + 18, along);
    y = y * (1 - sea) + (-1.8 - Math.max(0, along - shore) * 0.004) * sea;
    if (creek !== null) y -= (plot + 1.4) * Math.exp(-(((along - creek.at) / creek.width) ** 2));
    // The bank and fields sit inland; their low noise keeps the crest and fields even.
    if (bank !== null) {
      const inland = -along;
      const level = embankment(inland);
      const cover = smooth(bank, bank + 3, inland);
      y = y * (1 - cover) + (plot + level + ripple * 0.5) * cover;
    }
    return y;
  };
  return {
    seaward,
    // With no map the drawn shore stands to the south.
    north: seaward + Math.PI,
    at,
    grows(x, z) {
      const { along } = frame(x, z);
      if (along > edge) return false;
      if (bank !== null && -along > bank - 1.5) return false;
      return at(x, z) > 0.08;
    },
    grass(x, z) {
      if (bank === null) return 0;
      return smooth(bank - 0.5, bank + 2, -frame(x, z).along);
    },
  };
}

/**
 * How open the sky is above each leaf spray, 0 to 1: sprays under many others sit in their
 * shade. Neighbours are found through a grid, so a full crown takes milliseconds.
 */
function skyOpenness(leaves: readonly THREE.Matrix4[]): Float32Array {
  const cell = 0.7;
  const at = leaves.map((m) => new THREE.Vector3().setFromMatrixPosition(m));
  const grid = new Map<string, number[]>();
  const key = (x: number, z: number): string => `${String(x)},${String(z)}`;
  at.forEach((v, i) => {
    const k = key(Math.floor(v.x / cell), Math.floor(v.z / cell));
    const list = grid.get(k);
    if (list === undefined) grid.set(k, [i]);
    else list.push(i);
  });
  const out = new Float32Array(at.length);
  at.forEach((v, i) => {
    const cx = Math.floor(v.x / cell);
    const cz = Math.floor(v.z / cell);
    let cover = 0;
    for (let dx = -1; dx <= 1; dx += 1) {
      for (let dz = -1; dz <= 1; dz += 1) {
        for (const j of grid.get(key(cx + dx, cz + dz)) ?? []) {
          const o = at[j];
          if (o === undefined || o.y <= v.y + 0.05) continue;
          const d = Math.hypot(o.x - v.x, o.z - v.z);
          if (d < 0.85) cover += 1 - d / 0.85;
        }
      }
    }
    out[i] = Math.exp(-cover * 0.28);
  });
  return out;
}

/** Mean linear colour of a loaded texture, read from a small copy of its image. */
function meanColour(texture: THREE.Texture): [number, number, number] {
  const image = texture.image as CanvasImageSource | undefined;
  const canvas = document.createElement("canvas");
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext("2d");
  if (image === undefined || ctx === null) return [0.3, 0.27, 0.23];
  ctx.drawImage(image, 0, 0, 16, 16);
  const data = ctx.getImageData(0, 0, 16, 16).data;
  const sum = [0, 0, 0];
  for (let i = 0; i < 256; i += 1) {
    for (let c = 0; c < 3; c += 1) {
      sum[c] = (sum[c] ?? 0) + THREE.MathUtils.clamp((data[i * 4 + c] ?? 0) / 255, 0, 1) ** 2.2;
    }
  }
  return [(sum[0] ?? 0) / 256, (sum[1] ?? 0) / 256, (sum[2] ?? 0) / 256];
}

/** Ground level inside the plot, in metres above the water line, by tidal position. */
function plotLevelOf(position: string | null): number {
  return position === "Seaside" ? 0.24 : position === "Landward" ? 0.8 : 0.45;
}

/** The scene uses one water line; tidal position sets the ground around it instead. */
function waterLevel(): number {
  return 0;
}

/**
 * Far off, the fine ripples blur to a flat mirror and the sea turns into a white strip. Real
 * open water keeps its swell at a distance and its tilted facets reflect less of the bright
 * horizon, so blend in a long swell and cap the grazing reflection as distance grows.
 */
function roughenDistantWater(material: THREE.ShaderMaterial): void {
  material.fragmentShader = material.fragmentShader
    .replace(
      "vec4 noise = getNoise( worldPosition.xz * size );",
      `float far = smoothstep( 10.0, 200.0, length( eye - worldPosition.xyz ) );
        vec4 noise = getNoise( worldPosition.xz * size );
        vec4 swell = getNoise( worldPosition.xz * size * 0.22 );
        noise = mix( noise, swell * 1.6, far * 0.75 );
        // Where one pixel covers more ripples than it can show, the ripples alias and the sun's
        // glint jumps from pixel to pixel. Smooth them as the pixel's footprint grows.
        vec2 footprint = fwidth( worldPosition.xz * size );
        float blur = clamp( max( footprint.x, footprint.y ) * 0.35, 0.0, 1.0 );
        noise.xy *= 1.0 - blur * 0.85;`,
    )
    .replace(
      "sunLight( surfaceNormal, eyeDirection, 100.0, 2.0, 0.5, diffuseLight, specularLight );",
      `sunLight( surfaceNormal, eyeDirection, mix( 100.0, 24.0, blur ), 2.0 * ( 1.0 - 0.8 * blur ), 0.5, diffuseLight, specularLight );
        // No single pixel flares far above the rest: such sparks blink as the ripples move.
        specularLight = min( specularLight, vec3( 2.5 ) );`,
    )
    .replace(
      "vec3 scatter = max( 0.0, dot( surfaceNormal, eyeDirection ) ) * waterColor;",
      `reflectance = min( reflectance, mix( 0.7, 0.4, far ) );
        float band = 0.93 + 0.12 * swell.y;
        vec3 scatter = max( 0.0, dot( surfaceNormal, eyeDirection ) ) * waterColor;
        scatter += waterColor * far * 0.9 * band;`,
    );
  material.needsUpdate = true;
}

/**
 * Ground heights round the plot as a texture the water can read, metres from 2 below to 2 above
 * the water line in one byte. Vertices of an n by n grid become texel centres.
 */
function bedTexture(heights: Float32Array, n: number, water: number): THREE.DataTexture {
  const data = new Uint8Array(n * n * 4);
  for (let k = 0; k < n * n; k += 1) {
    const e = THREE.MathUtils.clamp(((heights[k] ?? -2) - water + 2) / 4, 0, 1);
    data[k * 4] = Math.round(e * 255);
    data[k * 4 + 3] = 255;
  }
  const t = new THREE.DataTexture(data, n, n);
  t.magFilter = THREE.LinearFilter;
  t.minFilter = THREE.LinearFilter;
  t.needsUpdate = true;
  return t;
}

/**
 * Where water meets mud, a surface that stays opaque to the last millimetre cuts a hard line
 * along the ground's triangles. Real shallow water clears as it thins: the mud shows through it
 * and the edge dissolves into a wet sheen. The water reads the depth beneath each point from the
 * ground heights and fades out, and pales, over its last few centimetres.
 */
function softenShore(
  material: THREE.ShaderMaterial,
  near: THREE.DataTexture,
  far: THREE.DataTexture,
  span: THREE.Vector4,
): void {
  material.transparent = true;
  material.uniforms.uBedNear = { value: near };
  material.uniforms.uBedFar = { value: far };
  material.uniforms.uBedSpan = { value: span };
  material.fragmentShader = `uniform sampler2D uBedNear;
uniform sampler2D uBedFar;
uniform vec4 uBedSpan;
float bedAt( vec2 p ) {
  vec2 n = ( p + uBedSpan.x ) / ( 2.0 * uBedSpan.x );
  if ( all( greaterThan( n, vec2( 0.0 ) ) ) && all( lessThan( n, vec2( 1.0 ) ) ) ) {
    n = n * ( uBedSpan.z - 1.0 ) / uBedSpan.z + 0.5 / uBedSpan.z;
    return texture2D( uBedNear, n ).r * 4.0 - 2.0;
  }
  vec2 f = ( p + uBedSpan.y ) / ( 2.0 * uBedSpan.y );
  if ( all( greaterThan( f, vec2( 0.0 ) ) ) && all( lessThan( f, vec2( 1.0 ) ) ) ) {
    f = f * ( uBedSpan.w - 1.0 ) / uBedSpan.w + 0.5 / uBedSpan.w;
    return texture2D( uBedFar, f ).r * 4.0 - 2.0;
  }
  return -2.0;
}
${material.fragmentShader}`.replace(
    "gl_FragColor = vec4( outgoingLight, alpha );",
    `float depth = worldPosition.y - bedAt( worldPosition.xz );
        float shallow = 1.0 - smoothstep( 0.0, 0.5, depth );
        outgoingLight = mix( outgoingLight, outgoingLight * 1.1 + waterColor * 0.08, shallow * 0.5 );
        gl_FragColor = vec4( outgoingLight, alpha * smoothstep( 0.0, 0.14, depth ) );`,
  );
  material.needsUpdate = true;
}

/** Viridis, a colour-blind safe sequential scale, from low to high. */
const SCALE = ["#440154", "#3b528b", "#21918c", "#5ec962", "#fde725"] as const;
export function scaleColour(share: number): THREE.Color {
  const t = THREE.MathUtils.clamp(share, 0, 1) * (SCALE.length - 1);
  const i = Math.min(Math.floor(t), SCALE.length - 2);
  return new THREE.Color(SCALE[i] ?? SCALE[0]).lerp(
    new THREE.Color(SCALE[i + 1] ?? SCALE[4]),
    t - i,
  );
}

/**
 * Small tag drawn on a canvas, used for the tree labels and the measuring staff. Drawn at three
 * times its layout size so the letters stay sharp on dense screens and when the view is enlarged.
 */
function tagTexture(text: string, width = 128): THREE.CanvasTexture {
  const k = 3;
  const canvas = document.createElement("canvas");
  canvas.width = width * k;
  canvas.height = 64 * k;
  const g = canvas.getContext("2d");
  if (g !== null) {
    g.scale(k, k);
    g.fillStyle = "rgba(16, 32, 25, 0.92)";
    g.beginPath();
    g.roundRect(4, 8, width - 8, 48, 12);
    g.fill();
    g.fillStyle = "#ffffff";
    let size = 30;
    g.textAlign = "center";
    g.textBaseline = "middle";
    // Longer Bangla words shrink to fit inside the tag rather than run off its ends.
    do {
      g.font = `bold ${String(size)}px 'Times New Roman', Tinos, 'Noto Serif Bengali', serif`;
      size -= 2;
    } while (size > 16 && g.measureText(text).width > width - 24);
    g.fillText(text, width / 2, 33);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

/** A soft round light, white in the middle and clear at the edge, tinted by the material. */
function glowTexture(): THREE.CanvasTexture {
  const size = 128;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const g = canvas.getContext("2d");
  if (g !== null) {
    const light = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    light.addColorStop(0, "rgba(255,255,255,0.9)");
    light.addColorStop(0.25, "rgba(255,255,255,0.35)");
    light.addColorStop(1, "rgba(255,255,255,0)");
    g.fillStyle = light;
    g.fillRect(0, 0, size, size);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** The evidence view's backdrop: lighter at the horizon, darker overhead, like a studio sweep. */
function sweepTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 4;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  if (g !== null) {
    const sweep = g.createLinearGradient(0, 0, 0, canvas.height);
    sweep.addColorStop(0, "#101513");
    sweep.addColorStop(0.62, EVIDENCE_BACKGROUND);
    sweep.addColorStop(1, "#2a3530");
    g.fillStyle = sweep;
    g.fillRect(0, 0, canvas.width, canvas.height);
  }
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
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
  readonly index: number;
  readonly name: string;
}

export function createTwin(host: HTMLElement, options: TwinOptions): Twin {
  const say =
    options.say ??
    ((english: string, values: Record<string, number>): string =>
      english.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? "")));
  // Edges are smoothed by multisampling in the post-processing target, not by the canvas.
  const renderer = new THREE.WebGLRenderer({
    antialias: false,
    powerPreference: "high-performance",
  });
  // Resolution follows the frame rate: it drops on a slow device until frames come smoothly
  // again, and climbs back towards the screen's own when there is time to spare. It never falls
  // below one pixel per screen point, under which a phone's sharp screen shows the scene as a blur;
  // phones keep up by drawing less instead. They start part way up and climb if they can.
  const sharpest = Math.min(window.devicePixelRatio, 2);
  const softest = Math.min(sharpest, 1);
  let pixelRatio = options.light ? Math.min(sharpest, 1.5) : sharpest;
  renderer.setPixelRatio(pixelRatio);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.2;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const weather: Weather = {
    uTime: { value: 0 },
    uCloud: { value: 1 },
    uSunView: { value: new THREE.Vector3() },
  };
  const withClouds = (shader: THREE.WebGLProgramParametersWithUniforms): void => {
    addClouds(shader, weather);
  };
  host.appendChild(renderer.domElement);
  renderer.domElement.setAttribute("tabindex", "0");
  const { assets } = options;
  const sharp = Math.min(renderer.capabilities.getMaxAnisotropy(), 8);

  // A photographed sky (partly cloudy, sun high) lights the scene and fills the background.
  // Its horizon colour sets the haze, so distant mud fades into the sky without a seam.
  const scene = new THREE.Scene();
  scene.background = assets.sky;
  scene.backgroundIntensity = 0.85;
  // Light coastal haze: distant forest softens without washing out the plot.
  const haze = new THREE.Fog("#a3a9b4", 130, 520);
  scene.fog = haze;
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
  light.shadow.mapSize.set(2048, 2048);
  light.shadow.camera.left = -42;
  light.shadow.camera.right = 42;
  light.shadow.camera.top = 42;
  light.shadow.camera.bottom = -42;
  light.shadow.camera.far = 240;
  light.shadow.bias = -0.0004;
  light.shadow.normalBias = 0.04;
  light.shadow.radius = 3;
  scene.add(light);

  const water = waterLevel();
  const layout = rng(hashString(options.plotId));
  const ring = SPACING * Math.sqrt(options.trees.length + 0.6) + 2.2;
  const blockHalf = blockHalfWidth(ring);
  /** Whether the scene is cut to the ground block now; see applyScene. */
  let blockCut = false;
  const tallest = Math.max(...options.trees.map((t) => t.height), 6);
  const distance = Math.max(ring * 2.4, tallest * 1.3);
  // The sun over the viewer's shoulder and to one side: crowns lit, stems and roots modelled.
  const viewAngle = azimuth - 0.75;
  // Where the site has a map, the ground comes from it; otherwise it is drawn from the tidal
  // position alone.
  const look = lookOf(options.site, options.position);
  const drawn: Terrain =
    options.map !== null && options.location !== null
      ? mapGround(options.map, options.location, plotLevelOf(options.position), ring, azimuth, {
          joinLand: look.joinLand,
          standLevel: look.standLevel,
        })
      : makeTerrain(options.site, options.position, ring, viewAngle);
  // Pools the ebb leaves on the low flats, kept out of the plot, where nothing takes root. Their
  // floor stays just above the water line and the ground shader draws the standing water, so
  // the edges stay soft instead of following the triangles of the ground.
  const poolAt = (x: number, z: number): number => {
    if (look.pools <= 0) return 0;
    const d = Math.hypot(x, z);
    if (d < ring + 3 || d > 125) return 0;
    const n = fbm(x * 0.17 + 71, z * 0.17 + 19, 3, 23);
    const low = 1 - smooth(water + 0.7, water + 1.1, drawn.at(x, z));
    return smooth(0.57, 0.67, n * look.pools) * smooth(ring + 3, ring + 9, d) * low;
  };
  // Tidal channels winding across the low flats: thin lines where a smooth noise field crosses
  // its middle value, a main network and, where the look calls for a dense one, finer side
  // channels. Like the pools, the ground shader draws their water: the open water surface, seen
  // edge-on in a channel a few metres wide, reads as a pale path. Kept out of the plot.
  const channelAt = (x: number, z: number): number => {
    if (look.channels <= 0) return 0;
    const d = Math.hypot(x, z);
    if (d < ring + 6 || d > 128) return 0;
    const low = 1 - smooth(water + 0.6, water + 0.95, drawn.at(x, z));
    if (low <= 0) return 0;
    const wide = 0.012 + 0.016 * look.channels;
    const main = Math.abs(fbm(x * 0.018 + 41, z * 0.018 + 7, 3, 61) - 0.5);
    let c = 1 - smooth(wide * 0.45, wide, main);
    if (look.channels > 0.3) {
      const fine = 0.02 * look.channels;
      const side = Math.abs(fbm(x * 0.045 + 3, z * 0.045 + 77, 2, 67) - 0.5);
      c = Math.max(c, (1 - smooth(fine * 0.4, fine, side)) * smooth(0.3, 0.6, look.channels));
    }
    return c * smooth(ring + 6, ring + 14, d) * low;
  };
  // Mud lying within a few centimetres of the water line meets the water surface at a grazing
  // angle, so the shore wanders across the triangles of the ground in a ragged line and shifts
  // with every centimetre of tide. Steepening the ground through the water line gives each shore
  // a clean bank, as tidal mud has, and keeps it where it is.
  const BANK = 0.12;
  const bank = (y: number): number => {
    const t = y - water;
    if (look.standLevel === null || Math.abs(t) >= BANK) return y;
    return water + Math.sign(t) * BANK * Math.sqrt(Math.abs(t) / BANK);
  };
  const terrain: Terrain =
    look.standLevel === null
      ? drawn
      : {
          ...drawn,
          at(x, z) {
            const y = bank(drawn.at(x, z));
            // Above the highest the drawn tide reaches (4 cm), so the two never meet and flicker.
            const wet = Math.max(poolAt(x, z), channelAt(x, z));
            return y - wet * Math.max(0, y - water - 0.09);
          },
          grows: (x, z) => drawn.grows(x, z) && poolAt(x, z) < 0.05 && channelAt(x, z) < 0.08,
        };
  // Salt pans on the open flats beyond the forest: rectangular beds between low earth dikes, some
  // flooded with brine and some white with salt crust. Only their colour is drawn on the ground.
  const panAt = (x: number, z: number): { bed: number; dike: number; crust: boolean } | null => {
    if (!look.saltPans || drawn.cover === undefined) return null;
    const d = Math.hypot(x, z);
    if (d < ring + 30) return null;
    const c = drawn.cover(x, z);
    const open = c === COVER.grass || c === COVER.bare || c === COVER.wetland || c === COVER.shrub;
    if (!open) return null;
    // Beds about 24 by 16 m on a grid turned to the site, as the pans are laid out in rows.
    const turn = 0.35;
    const u = (x * Math.cos(turn) + z * Math.sin(turn)) / 24;
    const v = (z * Math.cos(turn) - x * Math.sin(turn)) / 16;
    const fu = u - Math.floor(u);
    const fv = v - Math.floor(v);
    const edge = Math.min(fu, 1 - fu, (fv * 16) / 24, ((1 - fv) * 16) / 24);
    const dike = 1 - smooth(0.02, 0.05, edge);
    const cell = Math.floor(u) * 7 + Math.floor(v) * 13;
    return { bed: 1 - dike, dike, crust: ((cell % 5) + 5) % 5 < 2 };
  };
  const mudTint = new THREE.Color(look.mudTint);
  const groundAt = terrain.at;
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
      index: i,
      name: `Tree ${String(i + 1)}`,
    });
  });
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
      index: i,
      name: `Sapling ${String(i + 1)}`,
    });
  });

  // Context trees fill the spiral beyond the rope, leaving a strip clear around the plot and a
  // wider gap along the line of sight, so the plot can be seen from the overview.
  let slot = options.trees.length + 5;
  const facing = (x: number, z: number): number => {
    const a = Math.atan2(z, x) - viewAngle;
    return Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  };
  const open = (x: number, z: number): boolean =>
    Math.hypot(x, z) < ring + 4 ||
    (Math.hypot(x, z) < distance + 10 && facing(x, z) < 0.62) ||
    !terrain.grows(x, z);
  options.context.forEach((tree, i) => {
    let [x, z] = spiral(slot, layout);
    // Bounded so a plot hemmed in by water still finishes; the spiral soon reaches dry mud.
    for (let tries = 0; open(x, z) && tries < 4000; tries += 1) {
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
      index: i,
      name: "Tree from another plot of this site",
    });
  });

  // Photographed mud, darker and glossy where it stays wet, greener with algae at the waterline,
  // shaded under crowns, with broad patches so the tiled photo does not read as a pattern.
  const tiles = 260 / 2.2;
  for (const t of [assets.mud.map, assets.mud.normal, assets.mud.rough]) {
    t.repeat.set(tiles, tiles);
    t.anisotropy = sharp;
  }
  // The mud photo multiplies the vertex colour, so the satellite colour is divided by the
  // photo's own mean to come out as itself.
  const mud = meanColour(assets.mud.map);
  const sat: [number, number, number] = [0, 0, 0];
  // Under a stand the satellite saw tree tops, not the mud beneath, so only open ground and the
  // far canopy take its colour.
  /** Blends in the satellite colour and returns the share it took. */
  const satellite = (x: number, z: number, out: Float32Array, k: number, reach: number): number => {
    if (terrain.colour === undefined || reach <= 0) return 0;
    const d = Math.hypot(x, z);
    const share =
      reach * (1 - (terrain.forest?.(x, z) ?? 0) * (1 - THREE.MathUtils.smoothstep(d, 232, 275)));
    if (share <= 0.001) return 0;
    terrain.colour(x, z, sat);
    for (let c = 0; c < 3; c += 1) {
      const own = out[k + c] ?? 1;
      const want = Math.min(2.6, ((sat[c] ?? 0) * 1.0) / Math.max(mud[c] ?? 0.2, 0.02));
      out[k + c] = own * (1 - share) + want * share;
    }
    return share;
  };
  // Grass and algae on the flats: thin at the waterline, closed higher up, in broad patches.
  // Where the satellite colour is shown, it already carries whatever cover was there.
  const turfAt = (x: number, z: number, y: number): number => {
    if (look.turf <= 0) return 0;
    const patch = smooth(0.32, 0.6, fbm(x * 0.11 + 5, z * 0.11 + 9, 3, 31));
    const fine = 0.8 + 0.2 * fbm(x * 0.7, z * 0.7, 2, 37);
    return look.turf * smooth(water + 0.08, water + 0.32, y) * (0.4 + 0.6 * patch) * fine;
  };
  /** The site's mud colour: grey on the Chattogram coast, sandier on Nijhum Dwip. */
  const tintMud = (out: Float32Array, k: number): void => {
    out[k] = (out[k] ?? 1) * mudTint.r;
    out[k + 1] = (out[k + 1] ?? 1) * mudTint.g;
    out[k + 2] = (out[k + 2] ?? 1) * mudTint.b;
  };
  // Salt crust and brine, divided by the mud photo's mean like the satellite colour.
  const crust = new THREE.Color("#e4e2dc");
  const brine = new THREE.Color(look.waterColour).lerp(new THREE.Color("#c9ccc8"), 0.35);
  const paintPan = (
    pan: { bed: number; dike: number; crust: boolean },
    out: Float32Array,
    k: number,
  ): void => {
    const want = pan.crust ? crust : brine;
    const parts = [want.r, want.g, want.b];
    for (let c = 0; c < 3; c += 1) {
      const target = Math.min(2.6, (parts[c] ?? 0) / Math.max(mud[c] ?? 0.2, 0.02));
      out[k + c] = (out[k + c] ?? 1) * (1 - pan.bed) + target * pan.bed;
    }
  };
  const segments = options.light ? 180 : 260;
  const groundGeometry = new THREE.PlaneGeometry(260, 260, segments, segments);
  groundGeometry.rotateX(-Math.PI / 2);
  const gpos = groundGeometry.getAttribute("position");
  const colours = new Float32Array(gpos.count * 3);
  const wetness = new Float32Array(gpos.count);
  const turf = new Float32Array(gpos.count);
  const pools = new Float32Array(gpos.count);
  const crowns = placed
    .filter((p) => p.group !== "sapling")
    .map((p) => ({
      x: p.at.x,
      z: p.at.z,
      r: 1.2 + formOf(p.tree.species).crownWidth * p.tree.height * 0.25,
    }));
  const nearBed = new Float32Array(gpos.count);
  for (let i = 0; i < gpos.count; i += 1) {
    const x = gpos.getX(i);
    const z = gpos.getZ(i);
    const y = groundAt(x, z);
    gpos.setY(i, y);
    nearBed[i] = y;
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
    const green = terrain.grass(x, z);
    colours[i * 3] = base * (0.98 - algae * 0.25 + patch * 0.05) * (1 - green * 0.3);
    colours[i * 3 + 1] = base * (0.97 + algae * 0.1) * (1 + green * 0.18);
    colours[i * 3 + 2] = base * (0.95 - algae * 0.2) * (1 - green * 0.45);
    tintMud(colours, i * 3);
    // Beyond the plot the ground takes on the colour the satellite saw there.
    const seen = satellite(x, z, colours, i * 3, smooth(40, 125, Math.hypot(x, z)) * 0.92);
    pools[i] = Math.max(poolAt(x, z), channelAt(x, z));
    turf[i] = turfAt(x, z, y) * (1 - seen) * (1 - (pools[i] ?? 0));
    const pan = panAt(x, z);
    if (pan !== null) {
      paintPan(pan, colours, i * 3);
      if (!pan.crust) pools[i] = Math.max(pools[i] ?? 0, pan.bed);
      turf[i] = 0;
    }
  }
  groundGeometry.setAttribute("color", new THREE.BufferAttribute(colours, 3));
  groundGeometry.setAttribute("wet", new THREE.BufferAttribute(wetness, 1));
  groundGeometry.setAttribute("turf", new THREE.BufferAttribute(turf, 1));
  groundGeometry.setAttribute("pool", new THREE.BufferAttribute(pools, 1));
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
  // Grass and algae replace the mud colour but keep the photo's light and dark, so the cover
  // follows the relief. Sites without a cover compile without this step.
  const turfLinear = new THREE.Color(look.turfColour);
  const mudLum = Math.max(mud[0] * 0.3 + mud[1] * 0.59 + mud[2] * 0.11, 0.02);
  const turfStep =
    look.turf > 0
      ? `#include <color_fragment>
        float mudLight = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
        vec3 grass = vec3(${turfLinear.r.toFixed(4)}, ${turfLinear.g.toFixed(4)}, ${turfLinear.b.toFixed(4)})
          * clamp(mudLight / ${mudLum.toFixed(4)}, 0.35, 1.5);
        diffuseColor.rgb = mix(diffuseColor.rgb, grass, vTurf);`
      : "#include <color_fragment>";
  // Standing water in the pools: dark silt under a still surface that mirrors the sky.
  const silt = new THREE.Color(look.waterColour).multiplyScalar(0.55);
  const pooled = look.pools > 0 || look.channels > 0;
  const poolColour = pooled
    ? `${turfStep}
        float still = smoothstep(0.3, 0.6, vPool);
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(${silt.r.toFixed(4)}, ${silt.g.toFixed(4)}, ${silt.b.toFixed(4)}), still);`
    : turfStep;
  const poolRough = pooled ? "\nroughnessFactor = mix(roughnessFactor, 0.03, still);" : "";
  const poolFlat = pooled ? "\nnormal = normalize(mix(normal, nonPerturbedNormal, still));" : "";
  // Wet mud is smooth enough to mirror the sky; its relief also softens under the film of water.
  groundMaterial.onBeforeCompile = (shader) => {
    shader.vertexShader =
      `attribute float wet;\nattribute float turf;\nattribute float pool;\nvarying float vWet;\nvarying float vTurf;\nvarying float vPool;\n${shader.vertexShader}`.replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\nvWet = wet;\nvTurf = turf;\nvPool = pool;",
      );
    shader.fragmentShader =
      `varying float vWet;\nvarying float vTurf;\nvarying float vPool;\n${shader.fragmentShader}`
        .replace("#include <color_fragment>", poolColour)
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.12, vWet);${poolRough}`,
        )
        .replace(
          "#include <normal_fragment_maps>",
          `#include <normal_fragment_maps>\nnormal = normalize(mix(normal, nonPerturbedNormal, vWet * 0.6));${poolFlat}`,
        );
    addClouds(shader, weather);
  };
  const ground = new THREE.Mesh(groundGeometry, groundMaterial);
  ground.receiveShadow = true;
  scene.add(ground);

  // Coarser ground beyond the detailed square, so land runs on to the haze instead of ending
  // at an edge. Under the detailed square it is sunk out of sight.
  const farSize = 1400;
  const farSegments = 140;
  const farGeometry = new THREE.PlaneGeometry(farSize, farSize, farSegments, farSegments);
  const farBed = new Float32Array((farSegments + 1) ** 2);
  farGeometry.rotateX(-Math.PI / 2);
  {
    const fp = farGeometry.getAttribute("position");
    const fuv = farGeometry.getAttribute("uv");
    const fc = new Float32Array(fp.count * 3);
    const fw = new Float32Array(fp.count);
    const ft = new Float32Array(fp.count);
    for (let i = 0; i < fp.count; i += 1) {
      const x = fp.getX(i);
      const z = fp.getZ(i);
      const inside = Math.abs(x) < 125 && Math.abs(z) < 125;
      const y = groundAt(x, z);
      farBed[i] = y;
      // Past the drawn stand, the forest seen from afar is its canopy surface.
      const crown =
        terrain.canopy === undefined
          ? 0
          : terrain.canopy(x, z) * smooth(232, 275, Math.hypot(x, z));
      fp.setY(i, inside ? y - 0.6 : y + crown);
      const green = terrain.grass(x, z);
      const wet = THREE.MathUtils.clamp(1 - (y - water) / 0.35, 0, 1);
      fw[i] = crown > 0.5 ? 0 : wet;
      const base = 1.02 - wet * 0.25;
      fc[i * 3] = base * (1 - green * 0.3);
      fc[i * 3 + 1] = base * (1 + green * 0.18);
      fc[i * 3 + 2] = base * 0.95 * (1 - green * 0.45);
      tintMud(fc, i * 3);
      ft[i] = turfAt(x, z, y) * (1 - satellite(x, z, fc, i * 3, 0.92));
      const pan = inside ? null : panAt(x, z);
      if (pan !== null) {
        paintPan({ ...pan, bed: 0.85 }, fc, i * 3);
        ft[i] = 0;
      }
      // Same tile size as the detailed ground, so the mud photo does not jump in scale.
      fuv.setXY(i, fuv.getX(i) * (farSize / 260), fuv.getY(i) * (farSize / 260));
    }
    farGeometry.setAttribute("color", new THREE.BufferAttribute(fc, 3));
    farGeometry.setAttribute("wet", new THREE.BufferAttribute(fw, 1));
    farGeometry.setAttribute("turf", new THREE.BufferAttribute(ft, 1));
    farGeometry.setAttribute("pool", new THREE.BufferAttribute(new Float32Array(fp.count), 1));
    farGeometry.computeVertexNormals();
  }
  const farGround = new THREE.Mesh(farGeometry, groundMaterial);
  farGround.receiveShadow = true;
  scene.add(farGround);

  // Silty estuary water with reflections of the trees and sky.
  const ripples = waterNormals();
  const waterMesh = new Water(new THREE.PlaneGeometry(1600, 1600), {
    // A finer mirror keeps reflected stems and crowns steady instead of crawling as they sway.
    textureWidth: options.light ? 512 : 1024,
    textureHeight: options.light ? 512 : 1024,
    waterNormals: ripples,
    sunDirection: sun.clone().normalize(),
    sunColor: "#fff1d8",
    waterColor: look.waterColour,
    distortionScale: 0.9,
    fog: true,
    alpha: 0.95,
  });
  roughenDistantWater(waterMesh.material);
  const bedNear = bedTexture(nearBed, segments + 1, water);
  const bedFar = bedTexture(farBed, farSegments + 1, water);
  softenShore(
    waterMesh.material,
    bedNear,
    bedFar,
    new THREE.Vector4(130, farSize / 2, segments + 1, farSegments + 1),
  );
  waterMesh.rotation.x = -Math.PI / 2;
  waterMesh.position.y = water;
  const waterSize = waterMesh.material.uniforms.size;
  if (waterSize !== undefined) waterSize.value = 6;
  scene.add(waterMesh);

  for (const t of [assets.bark.map, assets.bark.normal]) t.anisotropy = sharp;
  const leafTex = {
    narrow: leafSpray(assets.leaves, "narrow", 2),
    broad: leafSpray(assets.leaves, "broad", 2),
  };
  const rootGeometry = new THREE.ConeGeometry(1, 1, 6, 1, true);
  rootGeometry.translate(0, 0.5, 0);
  const rootMaterial = new THREE.MeshStandardMaterial({ color: "#5a4c3c", roughness: 0.95 });
  rootMaterial.onBeforeCompile = withClouds;
  const finGeometry = wedge();
  // A spray is not flat: it folds along the middle and its tips curl down, so light changes
  // across each card instead of switching on and off as the card turns.
  const leafGeometry = new THREE.PlaneGeometry(1, 1, 4, 4);
  {
    const p = leafGeometry.attributes.position;
    if (p !== undefined) {
      for (let i = 0; i < p.count; i += 1) {
        const x = p.getX(i);
        const y = p.getY(i);
        p.setZ(i, (0.5 - Math.abs(x)) * 0.2 - (y + 0.5) * (y + 0.5) * 0.16);
      }
    }
    leafGeometry.computeVertexNormals();
  }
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
  const time = weather.uTime;
  const disposables: { dispose(): void }[] = [
    groundGeometry,
    farGeometry,
    groundMaterial,
    ripples,
    bedNear,
    bedFar,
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
    gloss: number,
    underside: number,
  ): THREE.MeshStandardMaterial {
    const m = new THREE.MeshStandardMaterial({
      map: leafTex[shape],
      // The leaves are photographed, so the species colour only nudges them.
      color: new THREE.Color(colour)
        .lerp(new THREE.Color(look.leafTint), look.leafTintShare)
        .lerp(new THREE.Color("#ffffff"), 0.35),
      alphaTest: 0.5,
      side: THREE.DoubleSide,
      // Mangrove leaves are thick and waxy; the glossier ones catch the sun.
      roughness: 0.78 - gloss * 0.38,
      envMapIntensity: 0.12,
      // Sunlight passing through leaves keeps shaded foliage green rather than sky blue.
      emissive: new THREE.Color(colour).multiplyScalar(0.22),
      emissiveMap: leafTex[shape],
    });
    const sway = options.reducedMotion ? "0.0" : "1.0";
    m.onBeforeCompile = (shader) => {
      shadeFoliage(shader);
      fadeEdgeOn(shader);
      shader.uniforms.uTime = time;
      shader.uniforms.uCrown = { value: centre };
      shader.uniforms.uUnder = { value: underside };
      // The underside of a leaf is paler and greyer than the top, which shows from below.
      shader.fragmentShader = `uniform float uUnder;
${shader.fragmentShader}`.replace(
        "#include <map_fragment>",
        `#include <map_fragment>
        if (!gl_FrontFacing) {
          float grey = dot(diffuseColor.rgb, vec3(0.3, 0.59, 0.11));
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(grey) * vec3(1.08, 1.14, 1.02), uUnder);
        }`,
      );
      shader.vertexShader = `uniform float uTime;\nuniform vec3 uCrown;\n${shader.vertexShader}`
        .replace(
          "#include <beginnormal_vertex>",
          `vec3 outward = normalize(instanceMatrix[3].xyz - uCrown + vec3(0.0, 0.4, 0.0));
          vec3 objectNormal = normalize(transpose(mat3(instanceMatrix)) * mix(outward, normal, 0.35));`,
        )
        .replace(
          "#include <project_vertex>",
          // Gusts roll through the stand as slow waves; the whole crown leans with them while
          // each cluster flutters on its own. Applied after instancing so the lean is shared.
          `vec4 mvPosition = vec4(transformed, 1.0);
          mvPosition = instanceMatrix * mvPosition;
          vec3 base = instanceMatrix[3].xyz;
          float gust = 0.6 + 0.4 * sin(uTime * 0.37 + base.x * 0.045 + base.z * 0.03)
            * sin(uTime * 0.11 + base.z * 0.02 + 1.3);
          float lean = sin(uTime * 1.2 + base.x * 0.12 + base.z * 0.09) * gust;
          float flutter = sin(uTime * 6.5 + base.x * 3.1 + base.y * 2.3 + position.x * 9.0) * 0.03 * gust;
          float reach = base.y * 0.014;
          mvPosition.x += (lean * reach + flutter) * ${sway};
          mvPosition.z += (lean * reach * 0.6 + flutter * 0.7) * ${sway};
          mvPosition.y += flutter * 0.4 * ${sway};
          mvPosition = modelViewMatrix * mvPosition;
          gl_Position = projectionMatrix * mvPosition;`,
        );
      addTranslucency(shader, weather);
      addClouds(shader, weather);
    };
    disposables.push(m);
    return m;
  }

  const pickable = new Map<THREE.Object3D, Placed>();
  interface Plant {
    readonly placed: Placed;
    readonly leaves: THREE.MeshStandardMaterial;
    readonly wood: THREE.MeshStandardMaterial;
    readonly colour: THREE.Color;
    readonly glow: THREE.Color;
  }
  const plants: Plant[] = [];
  const groups = {
    focus: new THREE.Group(),
    context: new THREE.Group(),
    sapling: new THREE.Group(),
  };
  scene.add(groups.focus, groups.context, groups.sapling);
  const markLevel = Math.max(water + 0.9, 0.6);

  const marks: { at: THREE.Vector3; radius: number }[] = [];
  // Where each plant's stem passes breast height, for the measuring tape on the selected plant.
  const breastOf = new Map<Placed, { at: THREE.Vector3; radius: number }>();
  // Trees from other plots that reach over the edge of the ground block: the cut would leave
  // scraps of their crowns hanging in the air, so they are left out while the block is on.
  const overEdge: THREE.Object3D[] = [];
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
    woodMaterial.onBeforeCompile = withClouds;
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
    const leaves = leafMaterial(form.leaf, form.leafShape, centre, form.gloss, form.underside);
    // A few leaves have turned before falling. The tint is divided by the material colour so
    // the turned leaves show their own colour rather than a muddy green.
    const turned = new THREE.Color(form.turning.colour);
    const turnTint = new THREE.Color(
      Math.min(6, (turned.r * 1.7) / Math.max(leaves.color.r, 0.05)),
      Math.min(6, (turned.g * 1.7) / Math.max(leaves.color.g, 0.05)),
      Math.min(6, (turned.b * 1.7) / Math.max(leaves.color.b, 0.05)),
    );
    const foliage = new THREE.InstancedMesh(leafGeometry, leaves, built.leaves.length);
    const tint = new THREE.Color();
    const r = rng(p.seed + 1);
    const sky = skyOpenness(built.leaves);
    built.leaves.forEach((m, i) => {
      foliage.setMatrixAt(i, m);
      const at = new THREE.Vector3().setFromMatrixPosition(m);
      const outer = at.distanceTo(centre) / reach;
      // Light reaching a spray: open sky above it and its place in the crown, in clumps of a
      // metre or so, as a canopy reads from a drone.
      const open = 0.6 * (sky[i] ?? 1) + 0.4 * Math.min(outer * 1.2, 1);
      const clump = 0.82 + 0.36 * fbm(at.x * 0.8 + p.at.x, at.z * 0.8 + at.y * 0.4 + p.at.z, 2, 29);
      const lightness = (0.3 + 0.7 * open) * clump * between(r, 0.9, 1.08);
      if (r() < form.turning.share) {
        tint.copy(turnTint).multiplyScalar(lightness * between(r, 0.8, 1.1));
      } else {
        // Young growth at the crown surface is a lighter, yellower green.
        const fresh = Math.max(0, outer - 0.75) * between(r, 0, 0.6);
        tint.setRGB(
          lightness * between(r, 0.92, 1.06) * (1 + fresh * 0.5),
          lightness * (1 + fresh * 0.3),
          lightness * between(r, 0.86, 1.0),
        );
      }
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
    if (p.group === "context") {
      const reach = new THREE.Box3().setFromObject(holder);
      const out = Math.max(-reach.min.x, reach.max.x, -reach.min.z, reach.max.z);
      if (out > blockHalf) overEdge.push(holder);
    }
    if (built.breast !== null) {
      const breast = { at: built.breast.at.clone().add(p.at), radius: built.breast.radius };
      breastOf.set(p, breast);
      if (p.group === "focus") marks.push(breast);
    }
    for (const part of [wood, foliage]) {
      pickable.set(part, p);
    }
    plants.push({
      placed: p,
      leaves,
      wood: woodMaterial,
      colour: leaves.color.clone(),
      glow: leaves.emissive.clone(),
    });
  }

  // The stand beyond the context trees, and the ground layer: ferns, bank grass, fallen wood.
  const contextReach = Math.max(
    distance + 8,
    ...placed.filter((p) => p.group === "context").map((p) => Math.hypot(p.at.x, p.at.z) + 3),
  );
  // Tong ghor, huts on stilts in the forest, placed first so the trees grow round them.
  const huts = machans({
    seed: hashString(`${options.plotId}-machans`),
    count: options.light ? 5 : 6,
    inner: ring + 16,
    outer: 110,
    groundAt,
    ground: (x, z) =>
      groundAt(x, z) > water + 0.08 && poolAt(x, z) < 0.05 && channelAt(x, z) < 0.05,
    stems: placed.map((p) => new THREE.Vector2(p.at.x, p.at.z)),
    onCompile: withClouds,
  });
  // A close stand to the edge of the drawn ground, then the canopy of the far ground.
  const standHeights = [...options.context, ...options.trees].map((t) => t.height);
  const band = forestBand({
    heights: standHeights,
    inner: contextReach,
    outer: 250,
    count: options.light ? TREE_COUNTS.stand.light : TREE_COUNTS.stand.full,
    spacing: spacingFor(look.standSpacing),
    cards: options.light ? 20 : 28,
    crown: look.crown,
    seed: hashString(`${options.plotId}-band`),
    water,
    groundAt,
    grows: (x, z) => terrain.grows(x, z) && huts.clear(x, z),
    leafTexture: leafTex.broad,
    bark: assets.bark,
  });
  // Under it, young trees and bushes fill the gaps between stems, as in an unthinned stand.
  const understorey = forestBand({
    heights: standHeights.map((h) => Math.max(1.6, h * 0.32)),
    inner: ring + 6,
    outer: 140,
    count: Math.round(
      (options.light ? TREE_COUNTS.understorey.light : TREE_COUNTS.understorey.full) *
        look.understorey,
    ),
    spacing: spacingFor(2.2),
    cards: 12,
    seed: hashString(`${options.plotId}-understorey`),
    water,
    groundAt,
    grows: (x, z) => terrain.grows(x, z) && !open(x, z) && huts.clear(x, z),
    leafTexture: leafTex.narrow,
    bark: assets.bark,
  });
  const surroundings = new THREE.Group();
  scene.add(surroundings);
  surroundings.add(band.group, understorey.group, huts.group);
  disposables.push(...huts.disposables);
  disposables.push(...understorey.disposables);
  if (terrain.cover !== undefined) {
    const village = buildVillage({
      seed: hashString(`${options.plotId}-village`),
      keepClear: Math.max(contextReach, 60),
      reach: 420,
      light: options.light,
      groundAt,
      cover: terrain.cover,
      built: COVER.built,
      grove: COVER.trees,
      water: COVER.water,
      canopyFrom: 232,
      // The map's villages keep their palms; tong ghor in the forest stand in for houses.
      homes: false,
      onCompile: withClouds,
    });
    surroundings.add(village.group);
    disposables.push(...village.disposables);
    // Trees on the land beyond the forest: fruit and timber trees round the homesteads, lines of
    // trees along the field bunds and roads, and clumps on the grassland. Drawn where the map
    // shows that cover; heights are typical of village trees, not measured.
    const cover = terrain.cover;
    const landTrees = forestBand({
      heights: [7, 8.5, 10, 11, 12.5, 14, 16],
      inner: Math.max(contextReach, 45),
      outer: 250,
      count: options.light ? TREE_COUNTS.land.light : TREE_COUNTS.land.full,
      spacing: spacingFor(4.5),
      cards: options.light ? 20 : 28,
      crown: "#b6c993",
      seed: hashString(`${options.plotId}-land-trees`),
      water,
      groundAt,
      grows: (x, z) => {
        if (groundAt(x, z) < water + 0.45 || !village.clear(x, z) || !huts.clear(x, z)) {
          return false;
        }
        const c = cover(x, z);
        const clumps = fbm(x * 0.045 + 13, z * 0.045 + 29, 3, 53);
        if (c === COVER.built) return clumps > 0.36;
        if (c === COVER.crops) return Math.abs(fbm(x * 0.02 + 3, z * 0.02 + 8, 2, 59) - 0.5) < 0.03;
        if (c === COVER.grass || c === COVER.shrub) return clumps > 0.55;
        return false;
      },
      leafTexture: leafTex.broad,
      bark: assets.bark,
    });
    surroundings.add(landTrees.group);
    disposables.push(...landTrees.disposables);
  }
  // Animals named in the descriptions of the site, on ground the map shows for them.
  if (look.deer > 0 || look.buffalo > 0) {
    const forestShare = terrain.forest;
    const animals = fauna({
      seed: hashString(`${options.plotId}-fauna`),
      inner: ring + 14,
      outer: 160,
      light: options.light,
      groundAt,
      deer: look.deer,
      buffalo: look.buffalo,
      // Chital browse in the open stand and on the meadows, on ground the tide has left.
      deerGround: (x, z) =>
        groundAt(x, z) > water + 0.15 && poolAt(x, z) < 0.05 && channelAt(x, z) < 0.05,
      // Buffalo graze the open char, or the grass on the flats where no open char is near.
      buffaloGround: (x, z) => {
        const y = groundAt(x, z);
        if (y < water + 0.05 || poolAt(x, z) > 0.05 || channelAt(x, z) > 0.05) return false;
        const char = !terrain.grows(x, z) && (forestShare?.(x, z) ?? 0) < 0.4;
        return char || turfAt(x, z, y) > 0.4;
      },
      onCompile: withClouds,
    });
    surroundings.add(animals.group);
    disposables.push(...animals.disposables);
  }
  const moored =
    look.boats > 0
      ? boats({
          seed: hashString(`${options.plotId}-boats`),
          count: look.boats,
          inner: ring + 20,
          outer: 420,
          water,
          groundAt,
          ...(terrain.water === undefined ? {} : { open: terrain.water }),
          onCompile: withClouds,
        })
      : null;
  if (moored !== null) {
    surroundings.add(moored.group);
    disposables.push(...moored.disposables);
  }
  if (look.hills !== null) {
    const range = hills({
      angle: terrain.north + THREE.MathUtils.degToRad(look.hills.bearing),
      spread: THREE.MathUtils.degToRad(look.hills.spread),
      distance: look.hills.distance,
      height: look.hills.height,
      radius: 600,
      haze: haze.color,
      seed: hashString(`${options.site}-hills`) % 97,
    });
    surroundings.add(range.group);
    disposables.push(...range.disposables);
  }
  const floor = groundLayer({
    ...assets.plants,
    seed: hashString(`${options.plotId}-ground`),
    water,
    ring,
    reach: contextReach,
    light: options.light,
    stems: placed.map((p) => new THREE.Vector2(p.at.x, p.at.z)),
    groundAt,
    grassy: terrain.grass,
    turf: (x, z) => turfAt(x, z, groundAt(x, z)) * (1 - Math.max(poolAt(x, z), channelAt(x, z))),
    tufts: look.tufts,
  });
  surroundings.add(floor.group);
  const mappedWater = terrain.water;
  if (look.nipa && mappedWater !== undefined) {
    const nipa = nipaStands({
      seed: hashString(`${options.plotId}-nipa`),
      inner: ring + 8,
      outer: 240,
      light: options.light,
      groundAt,
      bank: (x, z) => {
        const w = mappedWater(x, z);
        const y = groundAt(x, z);
        return w > 0.05 && w < 0.55 && y > water + 0.02 && y < water + 0.7;
      },
      onCompile: withClouds,
    });
    surroundings.add(nipa.group);
    disposables.push(...nipa.disposables);
  }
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
  surroundings.add(litter, holes);
  disposables.push(litterTex, flat, litterMaterial, holeGeometry, holeMaterial);

  // Field marks, drawn: each measured tree carries a paint band at breast height, where its diameter is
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
  const boundary = new THREE.Group();
  scene.add(boundary);
  boundary.add(ropeMesh);
  const stakeGeometry = new THREE.CylinderGeometry(0.025, 0.02, tapeHeight + 0.35, 6);
  const stakeMaterial = new THREE.MeshStandardMaterial({ color: "#8f7049", roughness: 0.9 });
  for (let i = 0; i < stakes; i += 1) {
    const a = (i / stakes) * Math.PI * 2;
    const stake = new THREE.Mesh(stakeGeometry, stakeMaterial);
    const x = Math.cos(a) * ring;
    const z = Math.sin(a) * ring;
    stake.position.set(x, groundAt(x, z) + (tapeHeight + 0.35) / 2 - 0.15, z);
    stake.castShadow = true;
    boundary.add(stake);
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
  boundary.add(rangingPole);
  disposables.push(
    ropeGeometry,
    ropeMaterial,
    stakeGeometry,
    stakeMaterial,
    poleTex,
    poleGeometry,
    poleMaterial,
  );

  // Number tags over the plants of this plot, matching the names in the records table.
  const TAG = 0.045;
  const labels = new THREE.Group();
  scene.add(labels);
  for (const plant of plants) {
    const p = plant.placed;
    // Saplings stay unlabelled: there are often more than twenty, and their tags hide the trees.
    if (p.group !== "focus") continue;
    const text = `T${String(p.index + 1)}`;
    const map = tagTexture(text);
    const material = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(p.at.x, p.at.y + p.tree.height + 0.5, p.at.z);
    sprite.center.set(0.5, 0);
    sprite.scale.set(TAG * 2, TAG, 1);
    sprite.material.sizeAttenuation = false;
    sprite.renderOrder = 10;
    labels.add(sprite);
    disposables.push(map, material);
  }

  // Colour by each plant's estimated biomass carbon as a share of the largest in the plot, with
  // the equations the source paper used for these plots.
  const carbonOf = (t: TwinTree): number => treeBiomass(t).carbon;
  const largest = Math.max(
    ...plants.filter((p) => p.placed.group !== "context").map((p) => carbonOf(p.placed.tree)),
    Number.MIN_VALUE,
  );
  let biomassOn = false;
  const paint = (): void => {
    for (const plant of plants) {
      if (plant.placed.group === "context") continue;
      if (biomassOn) {
        const c = scaleColour(carbonOf(plant.placed.tree) / largest);
        plant.leaves.color.copy(c).lerp(new THREE.Color("#ffffff"), 0.1);
        plant.leaves.emissive.copy(c).multiplyScalar(0.45);
      } else {
        plant.leaves.color.copy(plant.colour);
        plant.leaves.emissive.copy(plant.glow);
      }
    }
  };

  // The selected plant: a ring on the mud around its stem.
  const markerGeometry = new THREE.RingGeometry(0.85, 1, 48);
  markerGeometry.rotateX(-Math.PI / 2);
  const markerMaterial = new THREE.MeshBasicMaterial({
    color: "#c8f04a",
    transparent: true,
    opacity: 0.95,
    depthTest: false,
    side: THREE.DoubleSide,
  });
  const marker = new THREE.Mesh(markerGeometry, markerMaterial);
  marker.renderOrder = 9;
  marker.visible = false;
  scene.add(marker);
  disposables.push(markerGeometry, markerMaterial);
  let selected: Placed | null = null;
  let hovered: Placed | null = null;
  // Stems glow green when selected and amber under the pointer.
  const glow = (): void => {
    for (const plant of plants) {
      const p = plant.placed;
      plant.wood.emissive.setHex(p === selected ? 0x2a3a00 : p === hovered ? 0x3a2a00 : 0x000000);
    }
  };
  const toPicked = (p: Placed): Picked => ({
    kind: p.group === "focus" ? "tree" : p.group,
    index: p.index,
    name: p.name,
    tree: p.tree,
  });

  // The selected plant's record drawn to scale beside it: a staff in red and white metres up to
  // its measured height, and a yellow tape round the stem at breast height, where its diameter was taken.
  // The values on both come from the record; only the stem they stand by is drawn.
  const ruler = new THREE.Group();
  ruler.visible = false;
  scene.add(ruler);
  const staffGeometry = new THREE.CylinderGeometry(0.03, 0.03, 1, 8);
  staffGeometry.translate(0, 0.5, 0);
  const staffMaterials = [
    new THREE.MeshStandardMaterial({ color: "#c8372d", roughness: 0.6 }),
    new THREE.MeshStandardMaterial({ color: "#f2efe6", roughness: 0.6 }),
  ] as const;
  const tapeMaterial = new THREE.MeshStandardMaterial({ color: "#f0d23c", roughness: 0.5 });
  disposables.push(staffGeometry, ...staffMaterials, tapeMaterial);
  const RULER_TAG = 0.04;
  let rulerParts: { dispose(): void }[] = [];
  const rulerTag = (text: string, at: THREE.Vector3): void => {
    const map = tagTexture(text, 256);
    const material = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true });
    const sprite = new THREE.Sprite(material);
    sprite.position.copy(at);
    sprite.center.set(0, 0.5);
    sprite.scale.set(RULER_TAG * 4, RULER_TAG, 1);
    sprite.material.sizeAttenuation = false;
    sprite.renderOrder = 11;
    ruler.add(sprite);
    rulerParts.push(map, material);
  };
  const measure = (p: Placed | null, toward: THREE.Vector3 = camera.position): void => {
    ruler.clear();
    for (const part of rulerParts) part.dispose();
    rulerParts = [];
    ruler.visible = p !== null;
    if (p === null) return;
    const breast = breastOf.get(p) ?? {
      at: p.at.clone().add(new THREE.Vector3(0, BREAST_HEIGHT, 0)),
      radius: Math.max(p.tree.dbh / 200, 0.01),
    };
    // The staff stands on the side of the stem facing the viewer, clear of the bark.
    const side = new THREE.Vector3().subVectors(toward, p.at).setY(0);
    if (side.lengthSq() < 1e-6) side.set(1, 0, 0);
    side.normalize().multiplyScalar(breast.radius + 0.35);
    const foot = p.at.clone().add(side);
    foot.y = Math.max(groundAt(foot.x, foot.z), water);
    const top = p.at.y + p.tree.height;
    for (let y = foot.y, i = 0; y < top - 0.001; y += 1, i += 1) {
      const piece = new THREE.Mesh(staffGeometry, staffMaterials[i % 2]);
      piece.position.set(foot.x, y, foot.z);
      piece.scale.set(1, Math.min(1, top - y), 1);
      ruler.add(piece);
    }
    const tapeGeometry = new THREE.TorusGeometry(breast.radius * 1.06 + 0.012, 0.014, 6, 48);
    tapeGeometry.rotateX(Math.PI / 2);
    rulerParts.push(tapeGeometry);
    const tape = new THREE.Mesh(tapeGeometry, tapeMaterial);
    tape.position.copy(breast.at);
    ruler.add(tape);
    rulerTag(
      say("Height {height} m", { height: p.tree.height }),
      new THREE.Vector3(foot.x, top, foot.z),
    );
    rulerTag(
      say("Diameter {dbh} cm", { dbh: p.tree.dbh }),
      breast.at.clone().addScaledVector(side.clone().normalize(), breast.radius + 0.1),
    );
  };

  const choose = (p: Placed | null): void => {
    selected = p;
    glow();
    measure(p);
    if (p === null) {
      marker.visible = false;
    } else {
      const radius = Math.max(0.6, p.tree.dbh / 100 + 0.45);
      marker.scale.set(radius, 1, radius);
      marker.position.set(p.at.x, Math.max(p.at.y, water) + 0.05, p.at.z);
      marker.visible = true;
    }
    options.onSelect(p === null ? null : toPicked(p));
  };

  // Viewpoints: a drone above and to one side, a person at the rope, and straight down.
  const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 1200);
  const post = createPost(renderer, scene, camera, options.light);
  const plainPost = createPlainPost(renderer, scene, camera);
  const explorer = createExplorer({
    camera,
    canvas: renderer.domElement,
    groundAt,
    water: () => waterMesh.position.y,
    obstacles: placed.map((p) => ({ x: p.at.x, z: p.at.z, r: p.tree.dbh / 200 + 0.35 })),
    limit: ROAM,
    reducedMotion: options.reducedMotion,
  });
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true;
  controls.minDistance = 1;
  controls.maxDistance = 320;
  controls.maxPolarAngle = Math.PI / 2 - 0.02;
  // Moving about the whole forest, not only round the plot: right-drag, two fingers or the arrow
  // keys slide the view along the ground.
  controls.enablePan = true;
  controls.screenSpacePanning = false;
  controls.panSpeed = 1.4;
  controls.keyPanSpeed = 25;
  controls.listenToKeyEvents(renderer.domElement);
  // In the ground block the orbit's centre stays over the block.
  let roam = ROAM;
  /** Keeps the orbit's centre inside the drawn forest and the camera above the ground. */
  const stayInside = (): void => {
    const t = controls.target;
    const flat = Math.hypot(t.x, t.z);
    if (flat > roam) {
      const k = roam / flat;
      camera.position.x -= t.x * (1 - k);
      camera.position.z -= t.z * (1 - k);
      t.x *= k;
      t.z *= k;
    }
    const floor = Math.max(groundAt(camera.position.x, camera.position.z), water) + 0.9;
    if (camera.position.y < floor) camera.position.y = floor;
  };

  let now = 0;
  // Every camera move follows smooth curves for position and aim, so nothing cuts or jerks.
  let flight: {
    readonly path: THREE.CatmullRomCurve3;
    readonly aim: THREE.CatmullRomCurve3;
    readonly start: number;
    readonly duration: number;
    readonly ease: boolean;
  } | null = null;
  const travel = (
    points: readonly THREE.Vector3[],
    targets: readonly THREE.Vector3[],
    duration: number,
    ease = true,
  ): void => {
    const last = points[points.length - 1];
    const lastTarget = targets[targets.length - 1];
    if (last === undefined || lastTarget === undefined) return;
    if (options.reducedMotion) {
      camera.position.copy(last);
      controls.target.copy(lastTarget);
      controls.update();
      return;
    }
    flight = {
      path: new THREE.CatmullRomCurve3([camera.position.clone(), ...points], false, "centripetal"),
      aim: new THREE.CatmullRomCurve3([controls.target.clone(), ...targets], false, "centripetal"),
      start: now,
      duration,
      ease,
    };
  };
  const fly = (to: THREE.Vector3, target: THREE.Vector3, duration = 0.9): void => {
    travel([to], [target], duration);
  };
  controls.addEventListener("start", () => {
    flight = null;
  });

  const seaward = new THREE.Vector3(Math.cos(terrain.seaward), 0, Math.sin(terrain.seaward));
  const northward = new THREE.Vector3(Math.cos(terrain.north), 0, Math.sin(terrain.north));
  const ahead = new THREE.Vector3();
  const placeView = (name: View, animate: boolean): void => {
    if (name === "walk" || name === "fly") {
      flight = null;
      controls.enabled = false;
      const p = camera.position;
      // Walking starts at the rope if the camera is high above or far from the plot.
      if (name === "walk" && (p.y - groundAt(p.x, p.z) > 4 || Math.hypot(p.x, p.z) > ring * 4)) {
        const edge = ring + 1.2;
        p.set(Math.cos(viewAngle) * edge, 0, Math.sin(viewAngle) * edge);
        camera.lookAt(0, 1.6, 0);
      }
      camera.updateMatrixWorld();
      explorer.enter(name);
      return;
    }
    // Straight down, dragging moves over the forest like a map; elsewhere it turns the view.
    const map = name === "top";
    controls.mouseButtons.LEFT = map ? THREE.MOUSE.PAN : THREE.MOUSE.ROTATE;
    controls.mouseButtons.RIGHT = map ? THREE.MOUSE.ROTATE : THREE.MOUSE.PAN;
    controls.touches.ONE = map ? THREE.TOUCH.PAN : THREE.TOUCH.ROTATE;
    if (explorer.active() !== null) {
      explorer.leave();
      controls.target.copy(camera.position).add(explorer.forward(ahead).multiplyScalar(10));
      controls.enabled = true;
    }
    let to: THREE.Vector3;
    let target: THREE.Vector3;
    if (name === "aerial") {
      // High and to one side, looking down across the plot at about 30 degrees.
      // A tall narrow screen needs the drone further back to keep the whole plot in frame.
      const narrow = camera.aspect < 1 ? Math.pow(1 / camera.aspect, 0.8) : 1;
      // Far enough back that the setting beyond the plot (sea, creek or embankment) is in view,
      // or, in the ground block, the whole block and its walls.
      const reach = (blockCut ? blockHalf * 3.1 : Math.max(ring * 2.7, tallest * 1.75)) * narrow;
      const pitch = THREE.MathUtils.degToRad(33);
      const lookY = tallest * 0.24;
      to = new THREE.Vector3(
        Math.cos(viewAngle) * reach * Math.cos(pitch),
        lookY + reach * Math.sin(pitch),
        Math.sin(viewAngle) * reach * Math.cos(pitch),
      );
      target = new THREE.Vector3(0, lookY, 0);
      camera.fov = 50;
    } else if (name === "ground") {
      const edge = ring + 0.6;
      const x = Math.cos(viewAngle) * edge;
      const z = Math.sin(viewAngle) * edge;
      to = new THREE.Vector3(x, Math.max(groundAt(x, z), water) + 1.6, z);
      target = new THREE.Vector3(0, 3.2, 0);
      camera.fov = 62;
    } else {
      // Straight down with north up: the camera sits a hair to the south.
      camera.fov = 50;
      const fit = camera.aspect < 1 ? 1 / camera.aspect : 1;
      const height = (ring * 1.45 * fit) / Math.tan(THREE.MathUtils.degToRad(25)) + tallest;
      to = new THREE.Vector3(0, height, 0).addScaledVector(northward, -0.01);
      target = new THREE.Vector3(0, 0, 0);
    }
    camera.updateProjectionMatrix();
    if (animate) {
      fly(to, target);
    } else {
      camera.position.copy(to);
      controls.target.copy(target);
      controls.update();
    }
  };

  // Pointer: name the plant under it on hover, select it on a click that is not a drag.
  const raycaster = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const pick = (event: PointerEvent): Placed | null => {
    const box = renderer.domElement.getBoundingClientRect();
    pointer.set(
      ((event.clientX - box.left) / box.width) * 2 - 1,
      -((event.clientY - box.top) / box.height) * 2 + 1,
    );
    raycaster.setFromCamera(pointer, camera);
    const hit = raycaster
      .intersectObjects([...pickable.keys()], false)
      .find((h) => h.object.parent?.parent?.visible !== false);
    return hit === undefined ? null : (pickable.get(hit.object) ?? null);
  };
  const onMove = (event: PointerEvent): void => {
    if (event.buttons !== 0) return;
    const p = pick(event);
    if (p === hovered) return;
    hovered = p;
    glow();
    renderer.domElement.style.cursor = p === null ? "" : "pointer";
    options.onHover(p === null ? null : toPicked(p));
  };
  let down: { x: number; y: number } | null = null;
  const onDown = (event: PointerEvent): void => {
    down = { x: event.clientX, y: event.clientY };
  };
  const onUp = (event: PointerEvent): void => {
    if (down === null) return;
    const moved = Math.hypot(event.clientX - down.x, event.clientY - down.y);
    down = null;
    if (moved > 5) return;
    choose(pick(event));
  };
  const onLeave = (): void => {
    hovered = null;
    glow();
    options.onHover(null);
  };
  const canvas = renderer.domElement;
  canvas.addEventListener("pointermove", onMove);
  canvas.addEventListener("pointerdown", onDown);
  canvas.addEventListener("pointerup", onUp);
  canvas.addEventListener("pointerleave", onLeave);

  let width = 1;
  let height = 1;
  const resize = (): void => {
    const box = host.getBoundingClientRect();
    width = Math.max(box.width, 1);
    height = Math.max(box.height, 1);
    renderer.setSize(width, height);
    post.setSize(width, height);
    plainPost.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
  };
  const observer = new ResizeObserver(resize);
  observer.observe(host);
  resize();
  placeView("aerial", false);
  if (!options.reducedMotion) {
    // Arrive from high above and glide down onto the plot.
    const end = camera.position.clone();
    camera.position.multiplyScalar(1.8).add(new THREE.Vector3(0, tallest * 1.5, 0));
    controls.update();
    fly(end, controls.target.clone(), 3.6);
  }

  // What the page needs each frame: the compass, the scale bar and the tag of the selection.
  const north = northward;
  const forward = new THREE.Vector3();
  const anchor = new THREE.Vector3();
  const report = (): void => {
    forward.subVectors(controls.target, camera.position);
    forward.y = 0;
    // Looking straight down, the top view keeps north up.
    let northAngle = 0;
    if (forward.lengthSq() > 1e-6) {
      forward.normalize();
      northAngle = Math.atan2(north.z * forward.x - north.x * forward.z, forward.dot(north));
    }
    const reach = camera.position.distanceTo(controls.target);
    const span = 2 * reach * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    let tag: FrameState["tag"] = null;
    if (selected !== null) {
      anchor.set(selected.at.x, selected.at.y + selected.tree.height, selected.at.z);
      anchor.project(camera);
      if (anchor.z < 1 && Math.abs(anchor.x) < 1.1 && Math.abs(anchor.y) < 1.1) {
        tag = { x: ((anchor.x + 1) / 2) * width, y: ((1 - anchor.y) / 2) * height };
      }
    }
    let onFoot: FrameState["onFoot"] = null;
    if (explorer.active() === "walk") {
      const p = camera.position;
      onFoot = {
        fromCentre: Math.hypot(p.x, p.z),
        rope: ring,
        toSelected:
          selected === null
            ? null
            : Math.max(
                0,
                Math.hypot(p.x - selected.at.x, p.z - selected.at.z) - selected.tree.dbh / 200,
              ),
      };
    }
    options.onFrame({ north: northAngle, metresPerPixel: span / height, tag, onFoot });
  };

  // Drawn life over the plot, part of the drawn surroundings.
  const life = createLife({
    seed: hashString(`${options.plotId}-life`),
    ring,
    tallest,
    crowns: placed
      .filter((p) => p.group === "focus")
      .map((p) => new THREE.Vector3(p.at.x, p.at.y + p.tree.height, p.at.z)),
    groundAt,
    water: () => waterMesh.position.y,
    leafTexture: litterTex,
    light: options.light,
  });
  surroundings.add(life.group);
  // Tags keep one size on screen, so from far away they pile up. The nearest wins and any tag
  // that would cover it is hidden until the camera comes closer.
  const projected = new THREE.Vector3();
  const declutter = (): void => {
    if (!labels.visible) return;
    const t = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    const h = (TAG / t) * 1.1;
    const w = ((TAG * 2) / t / camera.aspect) * 1.05;
    const shown: { x: number; y: number }[] = [];
    const order = labels.children
      .map((s) => ({ s, d: s.position.distanceToSquared(camera.position) }))
      .sort((a, b) => a.d - b.d);
    for (const { s } of order) {
      projected.copy(s.position).project(camera);
      const clash = shown.some(
        (p) => Math.abs(p.x - projected.x) < w && Math.abs(p.y - projected.y) < h,
      );
      s.visible = projected.z < 1 && !clash;
      if (s.visible) shown.push({ x: projected.x, y: projected.y });
    }
  };
  // Evidence view: each measured stem of this plot as a cylinder from the ground to its recorded
  // height, as wide as its recorded diameter (never under MIN_DRAWN_DIAMETER, so saplings show),
  // in the colour of its height. The colour is mostly emitted, so the scale reads true; the sun
  // only shades the sides and casts each stem's shadow. A glow marks the top and foot of each
  // stem. A metre grid that follows the ground replaces the photographed ground and fades out
  // past the plot, and a staff beside the plot marks every metre up to the tallest stem.
  let evidenceOn = false;
  const evidence = new THREE.Group();
  evidence.visible = false;
  scene.add(evidence);
  const evidenceStems = new THREE.Group();
  evidence.add(evidenceStems);
  const ownPlants = placed.filter((p) => p.group !== "context");
  const highest = Math.max(...ownPlants.map((p) => p.tree.height), 1);
  const stemGeometry = new THREE.CylinderGeometry(1, 1, 1, 24);
  stemGeometry.translate(0, 0.5, 0);
  const tipGeometry = new THREE.SphereGeometry(1, 24, 16);
  const footGeometry = new THREE.PlaneGeometry(1, 1);
  footGeometry.rotateX(-Math.PI / 2);
  const stemGlow = glowTexture();
  disposables.push(stemGeometry, tipGeometry, footGeometry, stemGlow);
  for (const p of ownPlants) {
    const colour = new THREE.Color(heightColour(p.tree.height / highest));
    const material = new THREE.MeshStandardMaterial({
      color: colour.clone().multiplyScalar(0.3),
      emissive: colour,
      emissiveIntensity: 0.78,
      roughness: 0.55,
    });
    const halo = new THREE.SpriteMaterial({
      map: stemGlow,
      color: colour,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
    });
    const pool = new THREE.MeshBasicMaterial({
      map: stemGlow,
      color: colour,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      transparent: true,
      opacity: 0.55,
    });
    disposables.push(material, halo, pool);
    const radius = Math.max(p.tree.dbh / 100, MIN_DRAWN_DIAMETER) / 2;
    const stem = new THREE.Mesh(stemGeometry, material);
    stem.position.copy(p.at);
    stem.scale.set(radius, p.tree.height, radius);
    stem.castShadow = true;
    const focus = p.group === "focus";
    const tip = new THREE.Mesh(tipGeometry, material);
    tip.position.set(p.at.x, p.at.y + p.tree.height, p.at.z);
    tip.scale.setScalar(focus ? 0.22 : 0.12);
    const shine = new THREE.Sprite(halo);
    shine.position.copy(tip.position);
    shine.scale.setScalar(focus ? 1.5 : 0.8);
    const foot = new THREE.Mesh(footGeometry, pool);
    foot.position.set(p.at.x, p.at.y + 0.02, p.at.z);
    foot.scale.setScalar(Math.max(radius * 8, focus ? 1.1 : 0.6));
    evidenceStems.add(stem, tip, shine, foot);
    pickable.set(stem, p);
    pickable.set(tip, p);
  }
  const gridSpan = Math.ceil((ring + 4) / 5) * 10;
  {
    // The surface the grid is drawn on bends with the drawn ground, so every stem stands on it.
    const cells = Math.round(gridSpan / 0.5);
    const surface = new THREE.PlaneGeometry(gridSpan, gridSpan, cells, cells);
    surface.rotateX(-Math.PI / 2);
    const at = surface.getAttribute("position");
    for (let i = 0; i < at.count; i += 1) at.setY(i, groundAt(at.getX(i), at.getZ(i)) + 0.01);
    surface.computeVertexNormals();
    const gridMaterial = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: {
        uRing: { value: ring },
        uEdge: { value: gridSpan / 2 },
        uFloor: { value: new THREE.Color("#2b3732") },
        uMinor: { value: new THREE.Color("#4c5f56") },
        uMajor: { value: new THREE.Color("#8fa89b") },
      },
      vertexShader: `
        varying vec3 vWorld;
        void main() {
          vec4 world = modelMatrix * vec4(position, 1.0);
          vWorld = world.xyz;
          gl_Position = projectionMatrix * viewMatrix * world;
        }`,
      fragmentShader: `
        uniform float uRing;
        uniform float uEdge;
        uniform vec3 uFloor;
        uniform vec3 uMinor;
        uniform vec3 uMajor;
        varying vec3 vWorld;
        // Lines one pixel wide at any distance, so the grid neither shimmers nor thickens.
        float lines(vec2 p, float step) {
          vec2 c = p / step;
          vec2 d = abs(fract(c - 0.5) - 0.5) / fwidth(c);
          return 1.0 - min(min(d.x, d.y), 1.0);
        }
        void main() {
          float r = length(vWorld.xz);
          float fade = 1.0 - smoothstep(uRing, uEdge, r);
          float inside = 1.0 - smoothstep(uRing - 0.25, uRing + 0.25, r);
          float minor = lines(vWorld.xz, 1.0);
          float major = lines(vWorld.xz, 5.0);
          vec3 colour = mix(mix(uFloor, uMinor, minor), uMajor, major);
          float alpha = max(max(minor * 0.8, major), inside * 0.6) * fade;
          gl_FragColor = vec4(colour, alpha);
          #include <colorspace_fragment>
        }`,
    });
    const grid = new THREE.Mesh(surface, gridMaterial);
    const catcher = new THREE.ShadowMaterial({ opacity: 0.5, depthWrite: false });
    const shadows = new THREE.Mesh(surface, catcher);
    shadows.receiveShadow = true;
    shadows.renderOrder = 1;
    evidence.add(grid, shadows);
    disposables.push(surface, gridMaterial, catcher);

    // The staff: a pole beside the plot with a tick every metre and a tag every five.
    const staffMaterial = new THREE.MeshBasicMaterial({ color: "#dfe7e2" });
    // Behind the plot as first seen, a little to the left, so it never stands in front of a stem.
    const angle = viewAngle + Math.PI - 1.25;
    const sx = Math.cos(angle) * (ring + 1.4);
    const sz = Math.sin(angle) * (ring + 1.4);
    const base = groundAt(sx, sz);
    const top = Math.ceil(highest);
    const staff = new THREE.Group();
    const pole = new THREE.Mesh(stemGeometry, staffMaterial);
    pole.scale.set(0.035, top, 0.035);
    staff.add(pole);
    const tick = new THREE.BoxGeometry(1, 0.035, 0.035);
    disposables.push(staffMaterial, tick);
    for (let h = 1; h <= top; h += 1) {
      const mark = new THREE.Mesh(tick, staffMaterial);
      const long = h % 5 === 0;
      mark.scale.x = long ? 0.6 : 0.3;
      mark.position.set(mark.scale.x / 2, h, 0);
      staff.add(mark);
      if (!long && h !== top) continue;
      const map = tagTexture(say("{height} m", { height: h }));
      const tag = new THREE.SpriteMaterial({ map, depthTest: false, transparent: true });
      const sprite = new THREE.Sprite(tag);
      sprite.position.set(0.75, h, 0);
      sprite.center.set(0, 0.5);
      sprite.scale.set(TAG * 1.7, TAG * 0.85, 1);
      sprite.material.sizeAttenuation = false;
      sprite.renderOrder = 10;
      staff.add(sprite);
      disposables.push(map, tag);
    }
    staff.position.set(sx, base, sz);
    // Ticks point away from the plot so they never cross a stem.
    staff.rotation.y = -angle;
    evidence.add(staff);
  }
  const plainBackground = sweepTexture();
  disposables.push(plainBackground);
  // Hidden in the evidence view: the photographed ground, the water, the drawn crowns and the
  // paint bands.
  const decoration: THREE.Object3D[] = [
    ground,
    farGround,
    waterMesh,
    bands,
    groups.focus,
    groups.sapling,
  ];
  // Ground block: global clipping planes cut everything to a square round the plot, and walls
  // along its edges show the plot's soil core to 1 m, each layer at its depth below the drawn
  // ground and shaded by its measured bulk density. The ground surface stays as drawn.
  let blockOn = false;
  const blockActive = (): boolean => blockOn && !evidenceOn;
  const block = new THREE.Group();
  block.visible = false;
  scene.add(block);
  const blockPlanes = [
    new THREE.Plane(new THREE.Vector3(1, 0, 0), blockHalf),
    new THREE.Plane(new THREE.Vector3(-1, 0, 0), blockHalf),
    new THREE.Plane(new THREE.Vector3(0, 0, 1), blockHalf),
    new THREE.Plane(new THREE.Vector3(0, 0, -1), blockHalf),
  ];
  // The Water shader cannot be clipped, so in the block it lies on a plane the block's size.
  const seaWater = waterMesh.geometry;
  const blockWater = new THREE.PlaneGeometry(blockHalf * 2, blockHalf * 2);
  const blockBackground = new THREE.Color("#d9dfe2");
  const wallTexture = new THREE.CanvasTexture(document.createElement("canvas"));
  wallTexture.colorSpace = THREE.SRGBColorSpace;
  wallTexture.wrapS = THREE.RepeatWrapping;
  wallTexture.anisotropy = sharp;
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: wallTexture,
    roughness: 1,
    side: THREE.DoubleSide,
  });
  const cutWaterMaterial = new THREE.MeshStandardMaterial({
    color: look.waterColour,
    roughness: 0.3,
    transparent: true,
    opacity: 0.72,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  {
    // Each wall a strip that follows the ground along the edge, sampled every half metre, and in
    // front of it the water in section wherever the edge runs below the water line.
    const inset = blockHalf - 0.002;
    const steps = Math.ceil((blockHalf * 2) / 0.5);
    const soil: number[] = [];
    const soilUv: number[] = [];
    const wet: number[] = [];
    const corners: [number, number][] = [
      [-inset, -inset],
      [inset, -inset],
      [inset, inset],
      [-inset, inset],
      [-inset, -inset],
    ];
    for (let side = 0; side < 4; side += 1) {
      const [ax, az] = corners[side] ?? [0, 0];
      const [bx, bz] = corners[side + 1] ?? [0, 0];
      for (let i = 0; i < steps; i += 1) {
        const point = (k: number): [number, number, number] => {
          const t = k / steps;
          const x = ax + (bx - ax) * t;
          const z = az + (bz - az) * t;
          return [x, z, groundAt(x, z)];
        };
        const [x0, z0, g0] = point(i);
        const [x1, z1, g1] = point(i + 1);
        // Metres along the wall, so the hatching keeps one size.
        const u0 = ((side * steps + i) * 0.5) / 4;
        const u1 = u0 + 0.5 / 4;
        soil.push(
          ...[x0, g0 + 0.03, z0, x0, g0 - BLOCK_WALL_DEPTH, z0, x1, g1 + 0.03, z1],
          ...[x1, g1 + 0.03, z1, x0, g0 - BLOCK_WALL_DEPTH, z0, x1, g1 - BLOCK_WALL_DEPTH, z1],
        );
        soilUv.push(u0, 1, u0, 0, u1, 1, u1, 1, u0, 0, u1, 0);
        const w0 = Math.max(g0, water);
        const w1 = Math.max(g1, water);
        if (w0 > g0 + 0.005 || w1 > g1 + 0.005) {
          wet.push(
            ...[x0, w0, z0, x0, g0, z0, x1, w1, z1],
            ...[x1, w1, z1, x0, g0, z0, x1, g1, z1],
          );
        }
      }
    }
    const walls = new THREE.BufferGeometry();
    walls.setAttribute("position", new THREE.Float32BufferAttribute(soil, 3));
    walls.setAttribute("uv", new THREE.Float32BufferAttribute(soilUv, 2));
    walls.computeVertexNormals();
    block.add(new THREE.Mesh(walls, wallMaterial));
    disposables.push(walls, blockWater, wallTexture, wallMaterial, cutWaterMaterial);
    if (wet.length > 0) {
      const cut = new THREE.BufferGeometry();
      cut.setAttribute("position", new THREE.Float32BufferAttribute(wet, 3));
      cut.computeVertexNormals();
      const cutWater = new THREE.Mesh(cut, cutWaterMaterial);
      cutWater.renderOrder = 3;
      block.add(cutWater);
      disposables.push(cut);
    }
  }
  /** Paints the walls: one band per layer, a line between layers, hatching where none was kept. */
  const paintWalls = (strata: readonly Stratum[]): void => {
    const canvas = document.createElement("canvas");
    canvas.width = 64;
    canvas.height = 512;
    const g = canvas.getContext("2d");
    if (g === null) return;
    for (const band of wallBands(strata)) {
      const top = band.from * canvas.height;
      const bottom = band.to * canvas.height;
      g.fillStyle = band.colour;
      g.fillRect(0, top, canvas.width, bottom - top);
      if (!band.kept) {
        g.save();
        g.beginPath();
        g.rect(0, top, canvas.width, bottom - top);
        g.clip();
        g.strokeStyle = "rgba(70,60,50,0.28)";
        g.lineWidth = 2;
        for (let d = -canvas.width; d < canvas.height; d += 16) {
          g.beginPath();
          g.moveTo(0, top + d);
          g.lineTo(canvas.width, top + d + canvas.width);
          g.stroke();
        }
        g.restore();
      }
      g.fillStyle = "rgba(55,40,28,0.7)";
      g.fillRect(0, bottom - 2, canvas.width, 2);
    }
    wallTexture.image = canvas;
    wallTexture.needsUpdate = true;
  };

  const applyScene = (): void => {
    const cut = blockActive();
    blockCut = cut;
    evidence.visible = evidenceOn;
    for (const part of decoration) part.visible = !evidenceOn;
    farGround.visible = !evidenceOn && !cut;
    block.visible = cut;
    for (const tree of overEdge) tree.visible = !cut;
    renderer.clippingPlanes = cut ? blockPlanes : [];
    waterMesh.geometry = cut ? blockWater : seaWater;
    scene.background = evidenceOn ? plainBackground : cut ? blockBackground : assets.sky;
    renderer.toneMapping = evidenceOn ? THREE.NoToneMapping : THREE.NeutralToneMapping;
    scene.fog = evidenceOn || cut ? null : haze;
    roam = cut ? blockHalf : ROAM;
    applyLayer("surroundings");
    applyLayer("context");
  };

  // The evidence view skips the glow and grading and the tone curve, so each stem keeps the
  // colour of its height on the scale.
  const draw = (): void => {
    if (evidenceOn) plainPost.render(now);
    else post.render(now);
  };

  const timer = new THREE.Timer();
  const waterTime = waterMesh.material.uniforms.time;
  let frame = 0;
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
    plainPost.setSize(width, height);
  };
  const loop = (): void => {
    timer.update();
    now = timer.getElapsed();
    const delta = Math.min(timer.getDelta(), 0.1);
    adapt(delta);
    // Haze lies along the ground: looking down from height passes through less of it, so the
    // fog draws back as the camera climbs and the surroundings stay readable from above.
    const climb = Math.max(0, camera.position.y - 20);
    haze.near = 130 + climb * 1.2;
    haze.far = 520 + climb * 1.6;
    if (!options.reducedMotion) {
      time.value = now;
      if (waterTime !== undefined) waterTime.value = now * 0.4;
      // A slow tide breathing a few centimetres against the mud.
      waterMesh.position.y = water + Math.sin((now / 48) * Math.PI * 2) * 0.04;
      moored?.update(waterMesh.position.y, now);
      if (surroundings.visible) life.update(now, delta);
    }
    weather.uSunView.value.copy(sun).transformDirection(camera.matrixWorldInverse);
    if (flight !== null) {
      const raw = Math.min((now - flight.start) / flight.duration, 1);
      const k = flight.ease ? THREE.MathUtils.smootherstep(raw, 0, 1) : raw;
      flight.path.getPoint(k, camera.position);
      flight.aim.getPoint(k, controls.target);
      if (k >= 1) flight = null;
    }
    if (explorer.active() === null) {
      controls.update();
      stayInside();
    } else {
      explorer.update(delta);
      controls.target.copy(camera.position).add(explorer.forward(ahead).multiplyScalar(10));
    }
    // Depth precision follows the near plane. From the drone a near plane of a metre or two keeps
    // the mud and the water line apart hundreds of metres off, where 10 cm would let them flicker.
    const above =
      camera.position.y - Math.max(groundAt(camera.position.x, camera.position.z), water);
    const near = THREE.MathUtils.clamp(above * 0.08, 0.1, 2);
    if (Math.abs(near - camera.near) > 0.02) {
      camera.near = near;
      camera.updateProjectionMatrix();
    }
    declutter();
    draw();
    report();
    frame = requestAnimationFrame(loop);
  };
  loop();

  const layers: Record<Exclude<Layer, "biomass">, THREE.Object3D> = {
    boundary,
    labels,
    context: groups.context,
    surroundings,
  };
  const shown: Record<Exclude<Layer, "biomass">, boolean> = {
    boundary: true,
    labels: true,
    context: true,
    surroundings: true,
  };
  /** Layers that are decoration or not of this plot, kept off in the evidence view. */
  const hiddenInEvidence = (layer: Exclude<Layer, "biomass">): boolean =>
    layer === "surroundings" || layer === "context";
  const applyLayer = (layer: Exclude<Layer, "biomass">): void => {
    layers[layer].visible =
      shown[layer] &&
      !(evidenceOn && hiddenInEvidence(layer)) &&
      !(layer === "surroundings" && blockCut);
    if (layer === "surroundings") weather.uCloud.value = layers.surroundings.visible ? 1 : 0;
  };

  return {
    setLayer(layer, on) {
      if (layer === "biomass") {
        biomassOn = on;
        paint();
      } else {
        shown[layer] = on;
        applyLayer(layer);
      }
    },
    setEvidence(on) {
      evidenceOn = on;
      applyScene();
    },
    setBlock(on, strata) {
      if (on) paintWalls(strata);
      if (on === blockOn) return;
      blockOn = on;
      applyScene();
      // Bring the whole block into view, unless the visitor is walking or flying.
      if (blockCut && explorer.active() === null) placeView("aerial", true);
    },
    capture() {
      draw();
      return renderer.domElement.toDataURL("image/png");
    },
    view(name) {
      placeView(name, true);
    },
    locate(kind, index) {
      const p = placed.find(
        (x) => x.index === index && x.group === (kind === "tree" ? "focus" : "sapling"),
      );
      if (p === undefined) return;
      choose(p);
      if (explorer.active() === "walk") {
        // On foot, walk up to the stem as a surveyor would and look at its band at breast height.
        const stems = placed.map((q) => ({ x: q.at.x, z: q.at.z, r: q.tree.dbh / 200 + 0.35 }));
        const spot = standSpot(
          { x: p.at.x, z: p.at.z, radius: p.tree.dbh / 200 },
          camera.position,
          (x, z) =>
            groundAt(x, z) >= water - 0.35 &&
            stems.every((s) => Math.hypot(x - s.x, z - s.z) >= s.r),
        );
        const band =
          breastOf.get(p)?.at.clone() ?? new THREE.Vector3(p.at.x, p.at.y + BREAST_HEIGHT, p.at.z);
        // The staff stands a little round the stem, beside it as seen from the spot, not in front.
        const round = Math.atan2(spot.z - p.at.z, spot.x - p.at.x) + 1.3;
        measure(p, new THREE.Vector3(p.at.x + Math.cos(round), p.at.y, p.at.z + Math.sin(round)));
        explorer.goTo(spot, band);
        return;
      }
      const target = new THREE.Vector3(p.at.x, p.at.y + p.tree.height * 0.45, p.at.z);
      const away = new THREE.Vector3().subVectors(camera.position, controls.target).setY(0);
      if (away.lengthSq() < 1e-6) away.copy(seaward).negate();
      away.normalize();
      // From outside and above the crowns, so the stem is not hidden behind its neighbours.
      const reach = Math.max(p.tree.height * 2.2, 7);
      const to = target
        .clone()
        .addScaledVector(away, reach)
        .add(new THREE.Vector3(0, reach * 0.75, 0));
      fly(to, target);
    },
    clearSelection() {
      choose(null);
    },
    shoot(shot, seconds) {
      const at = (angle: number, distance: number, height: number): THREE.Vector3 => {
        const x = Math.cos(angle) * distance;
        const z = Math.sin(angle) * distance;
        return new THREE.Vector3(x, Math.max(groundAt(x, z), water) + height, z);
      };
      const centre = new THREE.Vector3(0, tallest * 0.3, 0);
      if (shot.kind === "establish") {
        // A slow crane down out of the sky towards the stand.
        travel(
          [
            at(viewAngle + 1.1, ring * 6.5, ring * 3.4),
            at(viewAngle + 0.45, ring * 3.4, ring * 1.4),
          ],
          [centre, centre],
          seconds,
        );
      } else if (shot.kind === "approach") {
        // Down to eye height at the survey tape.
        const eye = new THREE.Vector3(0, 2.2, 0);
        travel(
          [at(viewAngle + 0.2, ring * 2.2, tallest * 0.5), at(viewAngle, ring + 1.2, 1.65)],
          [centre, eye],
          seconds,
        );
      } else if (shot.kind === "tree") {
        const p = placed.find((x) => x.group === "focus" && x.index === shot.index);
        if (p === undefined) return;
        choose(p);
        const out = Math.atan2(p.at.z, p.at.x) + 0.6;
        const band = new THREE.Vector3(p.at.x, p.at.y + BREAST_HEIGHT, p.at.z);
        const look = (a: number, d: number, h: number): THREE.Vector3 =>
          new THREE.Vector3(p.at.x + Math.cos(a) * d, p.at.y + h, p.at.z + Math.sin(a) * d);
        // Up close at breast height, then circling a little and tilting up the stem.
        travel(
          [look(out, 3.4, 1.7), look(out + 0.35, 2.4, 1.4), look(out + 0.7, 2.6, 1.2)],
          [band, band, new THREE.Vector3(p.at.x, p.at.y + p.tree.height * 0.55, p.at.z)],
          seconds,
        );
      } else if (shot.kind === "canopy") {
        // Standing inside the plot and turning to look up into the crowns.
        const eye = at(viewAngle + 2.2, ring * 0.35, 1.6);
        const up = (a: number): THREE.Vector3 =>
          new THREE.Vector3(Math.cos(a) * 4, tallest * 0.85, Math.sin(a) * 4);
        travel(
          [eye, eye.clone().add(new THREE.Vector3(0.3, 0, 0.3))],
          [up(viewAngle), up(viewAngle + 1.4)],
          seconds,
        );
      } else if (shot.kind === "rise") {
        choose(null);
        // Straight up through the canopy to look down on the whole plot.
        travel(
          [
            at(viewAngle + 0.3, ring * 0.4, tallest * 1.1),
            at(viewAngle + 0.15, ring * 0.25, tallest * 2.6 + ring),
          ],
          [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0, 0, 0)],
          seconds,
        );
      } else {
        // A slow drone orbit to close.
        const steps = [0, 0.25, 0.5, 0.75, 1].map((t) =>
          at(viewAngle - 0.3 + t * 1.1, ring * 2.5, ring * 1.3),
        );
        travel(
          steps,
          steps.map(() => centre),
          seconds,
          false,
        );
      }
    },
    drive(input) {
      explorer.setPad(input);
    },
    setCinema(on) {
      if (on && explorer.active() !== null) explorer.leave();
      controls.enabled = !on;
      if (!on) flight = null;
    },
    zoom(factor) {
      if (explorer.active() !== null) return;
      const offset = new THREE.Vector3().subVectors(camera.position, controls.target);
      const length = THREE.MathUtils.clamp(
        offset.length() * factor,
        controls.minDistance,
        controls.maxDistance,
      );
      fly(controls.target.clone().add(offset.setLength(length)), controls.target.clone());
    },
    dispose() {
      cancelAnimationFrame(frame);
      observer.disconnect();
      canvas.removeEventListener("pointermove", onMove);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointerup", onUp);
      canvas.removeEventListener("pointerleave", onLeave);
      controls.dispose();
      for (const d of disposables) d.dispose();
      for (const part of rulerParts) part.dispose();
      life.dispose();
      explorer.dispose();
      post.dispose();
      plainPost.dispose();
      scene.traverse((o) => {
        if (o instanceof THREE.InstancedMesh) o.dispose();
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
