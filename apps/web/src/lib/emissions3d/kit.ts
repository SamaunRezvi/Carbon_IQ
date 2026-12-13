import * as THREE from "three";
import { corrugated } from "../twin/village";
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
    map: painted(corrugated(23), SHEET_TILE),
    color: new THREE.Color(0.6, 0.62, 0.64),
    roughness: 0.5,
    metalness: 0.55,
    side: THREE.DoubleSide,
  });
  // Seen down a stoking hole: coal burning in the bricks. Bright enough to bloom.
  const glow = new THREE.MeshStandardMaterial({
    color: new THREE.Color(0.1, 0.04, 0.01),
    emissive: new THREE.Color(1, 0.42, 0.1),
    emissiveIntensity: 4,
    roughness: 1,
  });
  const hole = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.01, 0.008, 0.006) });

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
