import * as THREE from "three";
import { rng } from "../twin/random";
import { BRICK_TILE, GROUND_TILE, type KilnAssets } from "./assets";
import {
  PAINT_TILE,
  ashTexture,
  hackTexture,
  mouldedTexture,
  settingTexture,
  stackTexture,
} from "./textures";

/** Metres covered by one tile of the ash texture. */
const ASH_TILE = 5;
/** Metres covered by one tile of the corrugated sheet texture. */
const SHEET_TILE = 2.4;

/** Materials shared by every kiln drawn on the page; built once, disposed with the view. */
export interface Kit {
  readonly brick: THREE.MeshStandardMaterial;
  /** Brick blackened by smoke, darkened through vertex colours. */
  readonly sooty: THREE.MeshStandardMaterial;
  /** Brick in merged pieces that each carry a tint. */
  readonly brickTinted: THREE.MeshStandardMaterial;
  readonly ash: THREE.MeshStandardMaterial;
  readonly earth: THREE.MeshStandardMaterial;
  readonly greenSetting: THREE.MeshStandardMaterial;
  readonly firedSetting: THREE.MeshStandardMaterial;
  readonly hack: THREE.MeshStandardMaterial;
  readonly stack: THREE.MeshStandardMaterial;
  readonly moulded: THREE.MeshStandardMaterial;
  readonly coal: THREE.MeshStandardMaterial;
  readonly clay: THREE.MeshStandardMaterial;
  readonly iron: THREE.MeshStandardMaterial;
  readonly steel: THREE.MeshStandardMaterial;
  readonly concrete: THREE.MeshStandardMaterial;
  readonly sheet: THREE.MeshStandardMaterial;
  readonly glow: THREE.MeshStandardMaterial;
  readonly hole: THREE.MeshBasicMaterial;
  dispose(): void;
}

function repeat<T extends THREE.Texture>(t: T, tile: number): T {
  const c = t.clone();
  c.wrapS = THREE.RepeatWrapping;
  c.wrapT = THREE.RepeatWrapping;
  c.repeat.set(1 / tile, 1 / tile);
  c.needsUpdate = true;
  return c;
}

/** Galvanised roofing with lapped seams, fine fluting and rain streaks. */
function zinc(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const r = rng(194);
  for (let x = 0; x < 512; x++) {
    const v = Math.floor(
      184 + 24 * Math.cos((x * Math.PI) / 8) + r() * 10 - (x % 128 < 3 ? 41 : 0),
    );
    ctx.fillStyle = `rgb(${String(v - 4)},${String(v)},${String(v + 3)})`;
    ctx.fillRect(x, 0, 1, 512);
  }
  for (let i = 0; i < 3500; i++) {
    ctx.fillStyle = i % 4 === 0 ? "#38291c23" : "#5331120e";
    ctx.fillRect(r() * 512, r() * 512, 1 + r() * 3, 1 + Math.pow(r(), 5) * 94);
  }
  for (let x = 0; x < 512; x += 48) {
    for (let y = 18; y < 512; y += 164) {
      ctx.fillStyle = "#43352cab";
      ctx.fillRect(x, y, 3, 3);
    }
  }
  const t = new THREE.CanvasTexture(canvas);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** Rain streaks, wind-blown dust and dark splash marks at ground level.
 * Project the dirt in metres across adjoining pieces of the same structure. */
export function weather(material: THREE.MeshStandardMaterial, soil: THREE.Texture | null): void {
  if (!soil) return;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.dirt = { value: soil };
    shader.fragmentShader =
      "uniform sampler2D dirt;\n" +
      shader.fragmentShader
        .replace(
          "#include <map_fragment>",
          `
      #include <map_fragment>
      vec3 world=(vec4(-vViewPosition,0.0)*viewMatrix).xyz+cameraPosition;
      vec2 plane=world.xz+world.y*vec2(0.73,0.57);
      float speckle=texture2D(dirt,plane*0.42).g;
      float streak=texture2D(dirt,world.xz*1.35+world.y*0.052).g;
      float dust=texture2D(dirt,plane*0.092).r;
      float splash=(1.0-smoothstep(0.0,0.7,world.y))*(0.33+streak);
      float weathering=clamp(splash+(0.32-streak)*0.54+(0.32-speckle)*0.65+(0.36-dust)*0.52,-0.15,0.66);
      diffuseColor.rgb*=1.0-weathering*vec3(0.78,0.92,1.0);
      `,
        )
        .replace(
          "#include <roughnessmap_fragment>",
          `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+weathering*0.26,0.19,1.0);`,
        );
  };
  material.customProgramCacheKey = () => "weathered-surface";
}

export function createKit(assets: KilnAssets, sharp: number): Kit {
  const textures: THREE.Texture[] = [];
  const keep = <T extends THREE.Texture>(t: T): T => {
    t.anisotropy = sharp;
    textures.push(t);
    return t;
  };
  const brickMap = keep(repeat(assets.brick.map, BRICK_TILE));
  const brickNormal = keep(repeat(assets.brick.normal, BRICK_TILE));
  const groundMap = keep(repeat(assets.ground.map, GROUND_TILE));
  const groundNormal = keep(repeat(assets.ground.normal, GROUND_TILE));
  const groundRough = keep(repeat(assets.ground.rough, GROUND_TILE));
  const painted = (t: THREE.CanvasTexture, tile = PAINT_TILE): THREE.CanvasTexture => {
    t.repeat.set(1 / tile, 1 / tile);
    return keep(t);
  };

  const brick = new THREE.MeshStandardMaterial({
    map: brickMap,
    normalMap: brickNormal,
    normalScale: new THREE.Vector2(0.9, 0.9),
    roughness: 0.92,
  });
  const sooty = brick.clone();
  sooty.vertexColors = true;
  const brickTinted = brick.clone();
  brickTinted.vertexColors = true;

  const ash = new THREE.MeshStandardMaterial({
    map: painted(ashTexture(41), ASH_TILE),
    normalMap: groundNormal,
    normalScale: new THREE.Vector2(0.6, 0.6),
    // Coal ash and soot over the kiln top: greyer and darker than the yard round it.
    color: new THREE.Color(0.66, 0.64, 0.62),
    roughness: 0.97,
  });
  const earth = new THREE.MeshStandardMaterial({
    map: groundMap,
    normalMap: groundNormal,
    roughnessMap: groundRough,
    color: new THREE.Color(1.4, 1.3, 1.18),
  });
  const greenSetting = new THREE.MeshStandardMaterial({
    map: painted(settingTexture(7, "green")),
    roughness: 0.95,
  });
  const firedSetting = new THREE.MeshStandardMaterial({
    map: painted(settingTexture(8, "fired")),
    // Freshly bared bricks still carry ash and dust.
    color: new THREE.Color(0.72, 0.66, 0.62),
    roughness: 0.95,
  });
  const hack = new THREE.MeshStandardMaterial({ map: painted(hackTexture(11)), roughness: 0.96 });
  const stack = new THREE.MeshStandardMaterial({
    map: painted(stackTexture(13)),
    roughness: 0.88,
    vertexColors: true,
  });
  const moulded = new THREE.MeshStandardMaterial({
    map: painted(mouldedTexture(17)),
    roughness: 0.96,
    alphaTest: 0.5,
    polygonOffset: true,
    polygonOffsetFactor: -2,
  });
  // Coal glints where a broken face catches the sun.
  const coal = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.03, 0.028, 0.026),
    normalMap: groundNormal,
    normalScale: new THREE.Vector2(1.8, 1.8),
    roughness: 0.58,
    metalness: 0,
  });
  const clay = earth.clone();
  clay.color = new THREE.Color(1.05, 0.78, 0.62);
  const iron = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.2, 0.13, 0.09),
    roughness: 0.7,
    metalness: 0.6,
  });
  const steel = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.42, 0.44, 0.46),
    roughness: 0.55,
    metalness: 0.7,
  });
  const concrete = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.66, 0.64, 0.6),
    normalMap: groundNormal,
    normalScale: new THREE.Vector2(0.3, 0.3),
    roughness: 0.9,
  });
  const sheet = new THREE.MeshStandardMaterial({
    map: painted(zinc(), SHEET_TILE),
    color: new THREE.Color(0.6, 0.62, 0.64),
    roughness: 0.5,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  // Seen down a stoking hole: coal burning in the bricks. Bright enough to bloom.
  sheet.bumpMap = sheet.map;
  sheet.bumpScale = 0.012;
  const glow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.1, 0.04, 0.01),
    emissive: new THREE.Color(1, 0.19, 0.013),
    emissiveIntensity: 6,
    roughness: 1,
  });
  const hole = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.01, 0.008, 0.006) });

  for (const m of [
    brick,
    brickTinted,
    ash,
    steel,
    iron,
    concrete,
    sheet,
    stack,
    hack,
    greenSetting,
    firedSetting,
  ])
    weather(m, groundMap);
  const materials = [
    brick,
    sooty,
    brickTinted,
    ash,
    earth,
    greenSetting,
    firedSetting,
    hack,
    stack,
    moulded,
    coal,
    clay,
    iron,
    steel,
    concrete,
    sheet,
    glow,
    hole,
  ];
  return {
    brick,
    sooty,
    brickTinted,
    ash,
    earth,
    greenSetting,
    firedSetting,
    hack,
    stack,
    moulded,
    coal,
    clay,
    iron,
    steel,
    concrete,
    sheet,
    glow,
    hole,
    dispose() {
      for (const m of materials) m.dispose();
      for (const t of textures) t.dispose();
    },
  };
}
