"use client";

import { useEffect, useRef, useState } from "react";
import type { BufferGeometry, Material, Object3D } from "three";
import type { Tree } from "../lib/trees";

interface Props {
  readonly trees: readonly Tree[];
  readonly colours: Readonly<Record<string, string>>;
}

/** Trees are spread on a spiral so none overlap. Their positions are not surveyed. */
function spiral(index: number, spacing: number): [number, number] {
  const radius = spacing * Math.sqrt(index + 0.5);
  const angle = index * 2.399963; // golden angle in radians
  return [radius * Math.cos(angle), radius * Math.sin(angle)];
}

export function PlotTwin({ trees, colours }: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "failed">("loading");
  const [hover, setHover] = useState("Move the pointer over a tree to read its measurements.");

  useEffect(() => {
    const element = host.current;
    if (element === null) return;
    let stop = (): void => undefined;
    const life = { cancelled: false };

    void (async () => {
      try {
        const THREE = await import("three");
        const { OrbitControls } = await import("three/examples/jsm/controls/OrbitControls.js");
        if (life.cancelled) return;

        const renderer = new THREE.WebGLRenderer({ antialias: true });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
        renderer.setClearColor(0xf3f5f3);
        element.appendChild(renderer.domElement);
        renderer.domElement.setAttribute("tabindex", "0");

        const scene = new THREE.Scene();
        scene.add(new THREE.HemisphereLight(0xffffff, 0x8a9a90, 1.4));
        const sun = new THREE.DirectionalLight(0xffffff, 1.2);
        sun.position.set(12, 30, 10);
        scene.add(sun);

        const spacing = 3;
        const reach = spacing * Math.sqrt(trees.length) + 3;
        const ground = new THREE.Mesh(
          new THREE.CircleGeometry(reach, 64),
          new THREE.MeshLambertMaterial({ color: 0xc9d3cc }),
        );
        ground.rotation.x = -Math.PI / 2;
        scene.add(ground);
        const grid = new THREE.GridHelper(
          Math.ceil(reach) * 2,
          Math.ceil(reach) * 2,
          0x8a9a90,
          0xb4c0b8,
        );
        grid.position.y = 0.01;
        scene.add(grid);

        // A 2 m post gives a sense of scale. It is not a measurement of the plot.
        const post = new THREE.Mesh(
          new THREE.CylinderGeometry(0.04, 0.04, 2, 12),
          new THREE.MeshLambertMaterial({ color: 0x1b2a24 }),
        );
        post.position.set(reach - 1, 1, 0);
        scene.add(post);

        const pickable: Object3D[] = [];
        const owner = new Map<Object3D, number>();
        const info = new Map<string, string>();
        trees.forEach((tree, i) => {
          const [x, z] = spiral(i, spacing);
          const colour = new THREE.Color(colours[tree.species] ?? "#009e73");
          const group = new THREE.Group();
          group.position.set(x, 0, z);

          const trunk = new THREE.Mesh(
            new THREE.CylinderGeometry(
              Math.max((tree.dbh / 200) * 0.8, 0.01),
              tree.dbh / 200,
              tree.height,
              12,
            ),
            new THREE.MeshLambertMaterial({ color: 0x6b5a4a }),
          );
          trunk.position.y = tree.height / 2;

          // Crowns were not measured. They are drawn as a standard shape on the top third.
          const crown = new THREE.Mesh(
            new THREE.SphereGeometry(1, 16, 12),
            new THREE.MeshLambertMaterial({ color: colour, transparent: true, opacity: 0.8 }),
          );
          const crownRadius = Math.min(Math.max(0.1 * tree.height, 0.3), 1.4);
          crown.scale.set(crownRadius, crownRadius * 0.8, crownRadius);
          crown.position.y = tree.height * 0.82;

          group.add(trunk, crown);
          for (const part of [trunk, crown]) {
            owner.set(part, i);
            pickable.push(part);
          }
          scene.add(group);
          info.set(
            String(i),
            `Tree ${String(i + 1)}: ${tree.species}, diameter ${String(tree.dbh)} cm, height ${String(tree.height)} m`,
          );
        });

        const camera = new THREE.PerspectiveCamera(45, 1, 0.1, 400);
        const tallest = Math.max(...trees.map((t) => t.height), 5);
        const distance = Math.max(reach, tallest * 1.4);
        camera.position.set(distance * 0.8, tallest * 0.75, distance);
        const controls = new OrbitControls(camera, renderer.domElement);
        controls.target.set(0, tallest * 0.4, 0);
        controls.enableDamping = true;
        controls.maxPolarAngle = Math.PI / 2 - 0.02;
        controls.listenToKeyEvents(renderer.domElement);
        controls.update();

        const raycaster = new THREE.Raycaster();
        const pointer = new THREE.Vector2();
        const onMove = (event: PointerEvent): void => {
          const box = renderer.domElement.getBoundingClientRect();
          pointer.set(
            ((event.clientX - box.left) / box.width) * 2 - 1,
            -((event.clientY - box.top) / box.height) * 2 + 1,
          );
          raycaster.setFromCamera(pointer, camera);
          const hit = raycaster.intersectObjects(pickable, false)[0];
          const index = hit === undefined ? undefined : owner.get(hit.object);
          if (index !== undefined) setHover(info.get(String(index)) ?? "");
        };
        renderer.domElement.addEventListener("pointermove", onMove);

        const resize = (): void => {
          const { width, height } = element.getBoundingClientRect();
          renderer.setSize(width, height);
          camera.aspect = width / Math.max(height, 1);
          camera.updateProjectionMatrix();
        };
        const observer = new ResizeObserver(resize);
        observer.observe(element);
        resize();

        let frame = 0;
        const loop = (): void => {
          controls.update();
          renderer.render(scene, camera);
          frame = requestAnimationFrame(loop);
        };
        loop();
        setStatus("ready");

        stop = () => {
          cancelAnimationFrame(frame);
          observer.disconnect();
          renderer.domElement.removeEventListener("pointermove", onMove);
          controls.dispose();
          scene.traverse((o) => {
            if (o instanceof THREE.Mesh) {
              (o.geometry as BufferGeometry).dispose();
              (o.material as Material).dispose();
            }
          });
          renderer.dispose();
          renderer.domElement.remove();
        };
      } catch {
        if (!life.cancelled) setStatus("failed");
      }
    })();

    return () => {
      life.cancelled = true;
      stop();
    };
  }, [trees, colours]);

  return (
    <div>
      <div
        ref={host}
        className="twin"
        role="img"
        aria-label="Three-dimensional view of the measured trees"
      >
        {status === "loading" && <p className="twin-note">Loading 3D view</p>}
        {status === "failed" && (
          <p className="twin-note">
            The 3D view could not start in this browser. The table below has the same data.
          </p>
        )}
      </div>
      <p className="muted" aria-live="polite">
        {hover}
      </p>
    </div>
  );
}
