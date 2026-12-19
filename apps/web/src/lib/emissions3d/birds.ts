import * as THREE from "three";
import { between, rng } from "../twin/random";

/**
 * A flock of egrets circling over the plain, drawn the same way as the birds in the twin: a
 * white body, folded neck, trailing legs and two wings that beat in bursts and then glide.
 */

export interface Flock {
  readonly group: THREE.Group;
  update(time: number): void;
  dispose(): void;
}

interface FlockOptions {
  readonly seed: number;
  readonly light: boolean;
  /** Radius of the open area the birds circle round. */
  readonly span: number;
}

export function createFlock(o: FlockOptions): Flock {
  const group = new THREE.Group();
  const r = rng(o.seed);
  const white = new THREE.MeshStandardMaterial({ color: "#f4f2ea", roughness: 0.75 });
  const dark = new THREE.MeshStandardMaterial({ color: "#2b2a24", roughness: 0.9 });
  const beak = new THREE.MeshStandardMaterial({ color: "#d9b23a", roughness: 0.6 });
  const wingMaterial = white.clone();
  wingMaterial.side = THREE.DoubleSide;
  const bodyGeometry = new THREE.SphereGeometry(1, 12, 8);
  bodyGeometry.scale(0.42, 0.11, 0.11);
  const neckGeometry = new THREE.SphereGeometry(1, 10, 6);
  neckGeometry.scale(0.13, 0.08, 0.075);
  const beakGeometry = new THREE.ConeGeometry(0.018, 0.16, 6);
  beakGeometry.rotateZ(-Math.PI / 2);
  const legGeometry = new THREE.CylinderGeometry(0.008, 0.006, 0.42, 4);
  legGeometry.rotateZ(Math.PI / 2);
  const wingShape = new THREE.Shape();
  wingShape.moveTo(0, 0);
  wingShape.bezierCurveTo(0.1, 0.25, 0.05, 0.6, -0.12, 0.78);
  wingShape.lineTo(-0.26, 0.7);
  wingShape.bezierCurveTo(-0.22, 0.4, -0.25, 0.15, -0.28, 0);
  wingShape.lineTo(0, 0);
  const wingGeometry = new THREE.ShapeGeometry(wingShape, 8);
  wingGeometry.rotateX(-Math.PI / 2);
  const disposables: { dispose(): void }[] = [
    white,
    dark,
    beak,
    wingMaterial,
    bodyGeometry,
    neckGeometry,
    beakGeometry,
    legGeometry,
    wingGeometry,
  ];

  interface Bird {
    readonly root: THREE.Group;
    readonly left: THREE.Mesh;
    readonly right: THREE.Mesh;
    readonly radius: number;
    readonly height: number;
    readonly speed: number;
    readonly phase: number;
    readonly flap: number;
    readonly centre: THREE.Vector2;
  }
  const birds: Bird[] = [];
  const flocks = o.light ? 1 : 2;
  const perFlock = o.light ? 4 : 6;
  for (let f = 0; f < flocks; f += 1) {
    // Circles kept wide of the site and above the tallest village trees, so no bird passes
    // through a chimney, a stack or a crown.
    const centre = new THREE.Vector2(between(r, -20, 20), between(r, -20, 20));
    const radius = between(r, o.span * 0.3, o.span * 0.4) * (f === 0 ? 1 : 1.5);
    const height = between(r, 30, 36) + f * 8;
    for (let i = 0; i < perFlock; i += 1) {
      const root = new THREE.Group();
      const body = new THREE.Mesh(bodyGeometry, white);
      const neck = new THREE.Mesh(neckGeometry, white);
      neck.position.set(0.42, 0.03, 0);
      const bill = new THREE.Mesh(beakGeometry, beak);
      bill.position.set(0.6, 0.04, 0);
      const legs = new THREE.Mesh(legGeometry, dark);
      legs.position.set(-0.55, -0.01, 0);
      const left = new THREE.Mesh(wingGeometry, wingMaterial);
      const right = new THREE.Mesh(wingGeometry, wingMaterial);
      left.position.set(0.05, 0.03, 0.05);
      right.position.set(0.05, 0.03, -0.05);
      // The wing shape spans towards -z; mirror it for the left side.
      left.scale.z = -1;
      root.add(body, neck, bill, legs, left, right);
      // A great egret spans about 1.5 m, and these are seen from far off, so they are drawn a
      // little larger to stay readable.
      root.scale.setScalar(1.7);
      group.add(root);
      birds.push({
        root,
        left,
        right,
        radius: radius + between(r, -3, 3),
        height: height + between(r, -3, 3),
        speed: between(r, 7, 9.5),
        phase: (i / perFlock) * 0.9 + f * 2.1 + between(r, -0.08, 0.08),
        flap: between(r, 2.2, 2.8),
        centre: centre.clone().add(new THREE.Vector2(between(r, -4, 4), between(r, -4, 4))),
      });
    }
  }

  const update = (time: number): void => {
    for (const b of birds) {
      const angle = b.phase + (time * b.speed) / b.radius;
      b.root.position.set(
        b.centre.x + Math.cos(angle) * b.radius,
        b.height + Math.sin(time * 0.3 + b.phase * 7) * 1.5,
        b.centre.y + Math.sin(angle) * b.radius,
      );
      // Heading along the circle, banked a little into the turn.
      b.root.rotation.set(0.18, -angle - Math.PI / 2, 0, "YXZ");
      // Flap in bursts, then glide with wings held level.
      const burst = Math.sin(time * 0.45 + b.phase * 11) > -0.2 ? 1 : 0.12;
      const beat = Math.sin(time * Math.PI * 2 * b.flap + b.phase * 5) * 0.55 * burst + 0.08;
      b.left.rotation.x = -beat;
      b.right.rotation.x = beat;
    }
  };
  update(0);

  return {
    group,
    update,
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
