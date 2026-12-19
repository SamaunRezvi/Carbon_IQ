import * as THREE from "three";
import type { Kiln } from "@carbon-iq/simulator/emissions";
import type { KilnAssets } from "./assets";
import { buildKiln, type Anchor, type KilnModel } from "./kiln";
import { buildCountry } from "./country";
import { createKit } from "./kit";
import { createPlume, WIND } from "./smoke";
import { dryingRows, plumeAmount, smokeDarkness } from "./sizes";
import { createStage, type OnScreen as Placed } from "./stage";
import { puffTexture } from "./textures";
import { buildSite, type Site, type YardAnchor } from "./yard";

/**
 * The brick kiln in 3D: a drawn brickfield on dry-season farmland with the chosen kiln, sized from
 * the cited layout, and a plume whose amount follows the kiln's simulated emission.
 */

export type LabelId = Anchor | YardAnchor | "plume";
export type OnScreen = Placed<LabelId>;

export interface KilnState {
  readonly kiln: Kiln;
  readonly bricks: number;
  /** The kiln's simulated emission, t CO2e a year, at the published values. */
  readonly tonnes: number;
}

export interface KilnViewOptions {
  readonly assets: KilnAssets;
  readonly light: boolean;
  readonly reducedMotion: boolean;
  readonly onFrame: (labels: readonly OnScreen[]) => void;
}

export interface KilnView {
  show(state: KilnState): void;
  /** Back to the starting view of the kiln shown. */
  frame(): void;
  snapshot(): Promise<Blob>;
  closeUp(): void;
  dispose(): void;
}

const IDS: readonly LabelId[] = [
  "chimney",
  "plume",
  "holes",
  "fan",
  "roof",
  "cars",
  "hacks",
  "stacks",
  "coal",
];

export function createKilnView(host: HTMLElement, options: KilnViewOptions): KilnView {
  const { assets } = options;
  const stage = createStage(host, {
    sky: assets.sky,
    light: options.light,
    reducedMotion: options.reducedMotion,
    label: "Drawn 3D view of the brick kiln; drag to turn it",
    shadowReach: 95,
    minDistance: 5,
    maxDistance: 460,
  });
  const { scene, camera } = stage;

  const kit = createKit(assets, stage.sharp);
  const world = buildCountry({
    earth: kit.earth,
    leaves: assets.leaves,
    bark: assets.bark,
    light: options.light,
    keepClear: 170,
  });
  scene.add(world.group);

  const puff = puffTexture(5);
  const plume = createPlume({
    texture: puff,
    max: options.light ? 170 : 340,
    startSize: 2.6,
    endSize: 24,
    life: 17,
    rise: 3.8,
    sun: stage.sun,
  });
  const wisps = createPlume({
    texture: puff,
    max: options.light ? 40 : 90,
    startSize: 0.5,
    endSize: 3.6,
    life: 5,
    rise: 0.9,
    sun: stage.sun,
  });
  wisps.setDarkness(0.22);
  scene.add(plume.mesh, wisps.mesh);

  let model: KilnModel | null = null;
  let site: Site | null = null;
  let shownKiln: Kiln | null = null;
  let shownRows = -1;
  let amount = 0;

  // Seen from the front and to the left, with the sun from the right: lit faces and shadows both
  // show the shape.
  const viewFrom = new THREE.Vector3(-0.59, 0.27, 0.8).normalize();
  const frame = (instant: boolean): void => {
    if (model === null) return;
    const h = model.layout.chimney.metres;
    // Tall chimneys pull the view up and back so the top and the smoke stay in frame.
    const aim = new THREE.Vector3(
      0,
      model.layout.plan === "oval" ? h * 0.48 : Math.max(5.4, h * 0.36),
      (model.reach.front - model.reach.back) / 2,
    );
    // A narrow frame, as on a phone held upright, backs off until the kiln's length fits.
    const across = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.aspect;
    const fit = (model.reach.x * 1.04) / across;
    const distance = Math.max(model.reach.x * 1.58, h * 2.64, 76, fit);
    stage.fly(aim.clone().addScaledVector(viewFrom, distance), aim, instant);
  };

  const rebuild = (kiln: Kiln, bricks: number): void => {
    const first = model === null;
    if (site !== null) {
      scene.remove(site.group);
      site.dispose();
    }
    if (kiln !== shownKiln || model === null) {
      if (model !== null) {
        scene.remove(model.group);
        model.dispose();
      }
      model = buildKiln(kit, kiln, options.light);
      scene.add(model.group);
      plume.setSources([model.mouth], model.mouthRadius * 0.6);
      wisps.setSources(model.vents, 0.1);
      plume.setDarkness(smokeDarkness(kiln));
    }
    site = buildSite(kit, model, bricks, options.light);
    scene.add(site.group);
    const { reach } = model;
    world.setYard(
      (reach.front - reach.back) / 2 + 14,
      reach.x + 40,
      (reach.front + reach.back) / 2 + 34,
    );
    const changedKiln = kiln !== shownKiln;
    shownKiln = kiln;
    shownRows = dryingRows(bricks);
    if (first) frame(true);
    else if (changedKiln) frame(false);
  };

  const labelPoint = (id: LabelId): THREE.Vector3 | undefined => {
    if (model === null) return undefined;
    if (id === "plume") {
      if (amount <= 0) return undefined;
      return model.mouth
        .clone()
        .addScaledVector(WIND, 3.5)
        .add(new THREE.Vector3(0, 9, 0));
    }
    if (id === "hacks" || id === "stacks" || id === "coal") return site?.anchors[id];
    return model.anchors[id];
  };

  stage.onTick((delta, now) => {
    if (!options.reducedMotion) world.update(now);
    plume.update(delta, camera, options.reducedMotion);
    wisps.update(delta, camera, options.reducedMotion);
    const points: [LabelId, THREE.Vector3][] = [];
    for (const id of IDS) {
      const at = labelPoint(id);
      if (at !== undefined) points.push([id, at]);
    }
    options.onFrame(stage.project(points));
  });

  return {
    show(state) {
      const rows = dryingRows(state.bricks);
      if (state.kiln !== shownKiln || rows !== shownRows) rebuild(state.kiln, state.bricks);
      amount = plumeAmount(state.tonnes);
      plume.setRate(amount * (options.light ? 10 : 20));
      wisps.setRate(amount > 0 ? (options.light ? 4 : 8) : 0);
      stage.start();
    },
    snapshot: stage.snapshot,
    frame() {
      frame(false);
    },
    closeUp() {
      if (!model) return;
      const at = model.anchors.holes ?? model.anchors.cars ?? model.anchors.fan;
      if (!at) return;
      const offset = model.anchors.holes
        ? new THREE.Vector3(-8, 5.8, 11)
        : new THREE.Vector3(9, 3.5, 11);
      stage.fly(at.clone().add(offset), at, false);
    },
    dispose() {
      if (site !== null) site.dispose();
      if (model !== null) model.dispose();
      world.dispose();
      plume.dispose();
      wisps.dispose();
      puff.dispose();
      kit.dispose();
      stage.dispose();
    },
  };
}
