import * as THREE from "three";

export type Roam = "walk" | "fly";

/** Movement asked for by keys or the on-screen pad: each axis from -1 to 1. */
export interface Drive {
  readonly forward: number;
  readonly right: number;
  readonly up: number;
  readonly run: boolean;
}

export interface Explorer {
  enter(mode: Roam): void;
  leave(): void;
  active(): Roam | null;
  /** Movement from the on-screen pad; keys are read by the explorer itself. */
  setPad(drive: Partial<Drive>): void;
  update(delta: number): void;
  /** Where the camera is looking, for the compass and the scale bar. */
  forward(out: THREE.Vector3): THREE.Vector3;
  dispose(): void;
}

interface Obstacle {
  readonly x: number;
  readonly z: number;
  readonly r: number;
}

interface Options {
  readonly camera: THREE.PerspectiveCamera;
  readonly canvas: HTMLCanvasElement;
  readonly groundAt: (x: number, z: number) => number;
  readonly water: () => number;
  readonly obstacles: readonly Obstacle[];
  /** How far from the plot centre the visitor may go, in metres. */
  readonly limit: number;
  readonly reducedMotion: boolean;
}

const EYE = 1.6;
const KEYS: Readonly<Record<string, keyof Omit<Drive, "run"> | "back" | "left" | "down">> = {
  KeyW: "forward",
  ArrowUp: "forward",
  KeyS: "back",
  ArrowDown: "back",
  KeyD: "right",
  ArrowRight: "right",
  KeyA: "left",
  ArrowLeft: "left",
  KeyE: "up",
  Space: "up",
  KeyQ: "down",
  KeyC: "down",
};

/**
 * Free movement through the scene: walking at eye height over mud and shallow water, kept out
 * of tree stems, or flying anywhere above the ground.
 */
export function createExplorer(o: Options): Explorer {
  let mode: Roam | null = null;
  let yaw = 0;
  let pitch = 0;
  let stride = 0;
  const held = new Set<string>();
  let run = false;
  let pad: Drive = { forward: 0, right: 0, up: 0, run: false };
  const velocity = new THREE.Vector3();
  const wish = new THREE.Vector3();
  const ahead = new THREE.Vector3();
  const side = new THREE.Vector3();

  const typing = (e: KeyboardEvent): boolean => {
    const t = e.target;
    return (
      t instanceof HTMLInputElement ||
      t instanceof HTMLTextAreaElement ||
      t instanceof HTMLSelectElement
    );
  };
  const onKeyDown = (e: KeyboardEvent): void => {
    if (mode === null || typing(e)) return;
    if (e.key === "Shift") run = true;
    if (e.code in KEYS) {
      held.add(e.code);
      e.preventDefault();
    }
  };
  const onKeyUp = (e: KeyboardEvent): void => {
    if (e.key === "Shift") run = false;
    held.delete(e.code);
  };
  let drag: { x: number; y: number } | null = null;
  const onDown = (e: PointerEvent): void => {
    if (mode === null) return;
    drag = { x: e.clientX, y: e.clientY };
  };
  const onMove = (e: PointerEvent): void => {
    if (mode === null || drag === null || e.buttons === 0) return;
    yaw -= (e.clientX - drag.x) * 0.0042;
    pitch = THREE.MathUtils.clamp(pitch - (e.clientY - drag.y) * 0.0042, -1.35, 1.35);
    drag = { x: e.clientX, y: e.clientY };
  };
  const onUp = (): void => {
    drag = null;
  };
  window.addEventListener("keydown", onKeyDown);
  window.addEventListener("keyup", onKeyUp);
  o.canvas.addEventListener("pointerdown", onDown);
  window.addEventListener("pointermove", onMove);
  window.addEventListener("pointerup", onUp);

  const axis = (positive: string, negative: string, padValue: number): number => {
    let v = padValue;
    for (const code of held) {
      if (KEYS[code] === positive) v += 1;
      if (KEYS[code] === negative) v -= 1;
    }
    return THREE.MathUtils.clamp(v, -1, 1);
  };

  return {
    enter(next) {
      const d = o.camera.getWorldDirection(new THREE.Vector3());
      yaw = Math.atan2(-d.x, -d.z);
      pitch = next === "walk" ? 0 : THREE.MathUtils.clamp(Math.asin(d.y), -1.35, 1.35);
      velocity.set(0, 0, 0);
      mode = next;
      if (next === "walk") {
        const p = o.camera.position;
        p.y = Math.max(o.groundAt(p.x, p.z), o.water()) + EYE;
      }
    },
    leave() {
      mode = null;
      held.clear();
      pad = { forward: 0, right: 0, up: 0, run: false };
    },
    active() {
      return mode;
    },
    setPad(drive) {
      pad = { ...pad, ...drive };
    },
    forward(out) {
      return out.set(
        -Math.sin(yaw) * Math.cos(pitch),
        Math.sin(pitch),
        -Math.cos(yaw) * Math.cos(pitch),
      );
    },
    update(delta) {
      if (mode === null) return;
      const cam = o.camera;
      const f = axis("forward", "back", pad.forward);
      const r = axis("right", "left", pad.right);
      const u = axis("up", "down", pad.up);
      const fast = run || pad.run;
      const speed = mode === "walk" ? (fast ? 4.2 : 1.5) : fast ? 30 : 9;

      if (mode === "walk") ahead.set(-Math.sin(yaw), 0, -Math.cos(yaw));
      else this.forward(ahead);
      side.set(Math.cos(yaw), 0, -Math.sin(yaw));
      wish.set(0, 0, 0).addScaledVector(ahead, f).addScaledVector(side, r);
      if (mode === "fly") wish.y += u;
      if (wish.lengthSq() > 1) wish.normalize();
      wish.multiplyScalar(speed);
      // Ease into and out of motion rather than starting and stopping dead.
      velocity.lerp(wish, Math.min(1, delta * 7));
      const fromX = cam.position.x;
      const fromZ = cam.position.z;
      cam.position.addScaledVector(velocity, delta);
      // On foot the visitor stops at the water's edge rather than walking out over the sea.
      if (mode === "walk" && o.groundAt(cam.position.x, cam.position.z) < o.water() - 0.35) {
        cam.position.x = fromX;
        cam.position.z = fromZ;
        velocity.x = 0;
        velocity.z = 0;
      }

      // Stay within the drawn area.
      const flat = Math.hypot(cam.position.x, cam.position.z);
      if (flat > o.limit) {
        cam.position.x *= o.limit / flat;
        cam.position.z *= o.limit / flat;
      }
      const floor = Math.max(o.groundAt(cam.position.x, cam.position.z), o.water());
      if (mode === "walk") {
        // Step round stems instead of through them.
        for (const s of o.obstacles) {
          const dx = cam.position.x - s.x;
          const dz = cam.position.z - s.z;
          const d = Math.hypot(dx, dz);
          if (d < s.r && d > 1e-4) {
            cam.position.x = s.x + (dx / d) * s.r;
            cam.position.z = s.z + (dz / d) * s.r;
          }
        }
        const moving = Math.hypot(velocity.x, velocity.z);
        stride += moving * delta * 1.9;
        const bob = o.reducedMotion ? 0 : Math.sin(stride * Math.PI) * 0.035 * Math.min(moving, 1);
        const eye = floor + EYE + bob;
        cam.position.y += (eye - cam.position.y) * Math.min(1, delta * 12);
      } else {
        cam.position.y = THREE.MathUtils.clamp(cam.position.y, floor + 0.6, 160);
      }
      cam.rotation.set(pitch, yaw, 0, "YXZ");
    },
    dispose() {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("keyup", onKeyUp);
      o.canvas.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
    },
  };
}
