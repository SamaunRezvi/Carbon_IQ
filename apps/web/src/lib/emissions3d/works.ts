import * as THREE from "three";
import { bar, box, metreUV } from "./shapes";
import type { Kit } from "./kit";

/** The photographed ground supplies aggregate, with larger wear marks in
 * world space so they continue across the expansion joints. */
export function pavement(m: THREE.MeshStandardMaterial, earth: THREE.MeshStandardMaterial) {
  m.map = earth.map;
  m.normalScale.set(0.42, 0.42);
  m.onBeforeCompile = (shader) => {
    shader.fragmentShader =
      `
      float hashSlab(vec2 p) {
        vec3 q=fract(p.xyx*vec3(0.1031,0.0973,0.1099));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float stain(vec2 p){
        vec2 i=floor(p), f=smoothstep(0.0,1.0,fract(p));
        return mix(mix(hashSlab(i),hashSlab(i+vec2(1,0)),f.x),
          mix(hashSlab(i+vec2(0,1)),hashSlab(i+1.0),f.x),f.y);
      }
    ` +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `
      #include <map_fragment>
      vec2 p=(vec4(-vViewPosition,0.0)*viewMatrix).xz+cameraPosition.xz;
      vec2 tile=p/vec2(4.8,3.6);
      vec2 edge=abs(fract(tile+0.5)-0.5)*vec2(4.8,3.6);
      float d=min(edge.x,edge.y);
      float aa=length(fwidth(p))*0.46;
      float grit=clamp(dot(diffuseColor.rgb,vec3(0.9,1.4,0.6)),0.45,1.55);
      float mottling=stain(p*0.24)*0.51+stain(p*1.39)*0.32+stain(p*4.4)*0.17;
      float variation=hashSlab(floor(tile));
      float wear=mix(0.8,1.02,smoothstep(0.05,0.85,mottling))*(0.89+variation*0.15);
      float joint=1.0-smoothstep(0.005,0.02+aa,d);
      wear *= 1.0 - 0.49*joint * (0.018 / (aa+0.018)) - 0.13*(1.0-smoothstep(0.0,0.18,d));
      float path = abs(abs(p.y-19.0-0.8*sin(p.x*0.17))-0.91);
      wear *= 1.0 - 0.27*(1.0-smoothstep(0.08,0.43,path))*smoothstep(0.21,0.67,mottling);
      vec3 concrete=mix(vec3(0.24,0.23,0.21),vec3(0.35,0.35,0.337),smoothstep(0.12,0.78,mottling));
      vec2 site=abs(p-vec2(34.0,8.0))-vec2(10.6,7.1);
      float border=max(site.x,site.y);
      float line=1.0-smoothstep(0.035,0.09+aa,abs(border));
      float hatch=sin((p.x+p.y)*10.0);
      if(border>0.08 && border<0.66 && abs(p.x-34.0)>9.0)line+=smoothstep(-0.15,0.15,hatch);
      if(abs(p.y-22.0)<0.075 && fract(p.x/3.0)>0.3)line=0.85;
      diffuseColor.rgb=mix(concrete,vec3(0.95,0.59,0.085),clamp(line,0.0,1.0)*smoothstep(0.11,0.42,mottling))*grit*wear;
    `,
      );
  };
}

type Put = (m: THREE.Material, g: THREE.BufferGeometry) => void;
interface Enamels {
  frame: THREE.Material;
  yellow: THREE.Material;
  red: THREE.Material;
  jacket: THREE.Material;
  dial: THREE.Material;
  black: THREE.Material;
}
const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

/** Boiler small parts are built relative to its horizontal axis. Merge them
 * with the main plant by finish, including the bolts, gauges and valves. */
export function fittings(
  put: Put,
  kit: Kit,
  paint: Enamels,
  x: number,
  y: number,
  z: number,
  radius: number,
  length: number,
) {
  const { frame, yellow, red, jacket, dial, black } = paint;
  const front = x - length / 2;
  const line = (m: THREE.Material, r: number, ...path: THREE.Vector3[]) => {
    path.forEach((p, i) => {
      const prev = path[i - 1];
      if (prev) put(m, bar(prev, p, r, 14));
      if (i > 0 && i < path.length - 1)
        put(m, new THREE.SphereGeometry(r, 12, 8).translate(p.x, p.y, p.z));
    });
  };
  const valve = (px: number, py: number, pz: number) => {
    line(kit.iron, 0.045, v(px, py, pz), v(px, py + 0.38, pz));
    line(frame, 0.127, v(px, py - 0.09, pz), v(px, py + 0.15, pz));
    put(
      red,
      new THREE.TorusGeometry(0.235, 0.025, 7, 24)
        .rotateX(Math.PI / 2)
        .translate(px, py + 0.38, pz),
    );
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI) / 3;
      put(red, box(0.47, 0.026, 0.029, px, py + 0.365, pz, a));
    }
  };
  for (let i = 0; i <= 8; i++) {
    const px = front + (i * length) / 8;
    const end = i === 0 || i === 8;
    const r = radius + (end ? 0.068 : 0.016);
    line(
      end ? frame : kit.steel,
      end ? 0.105 : 0.025,
      v(px, y + radius, z),
      v(px, y + radius + 0.065, z),
    );
    put(
      end ? frame : kit.steel,
      metreUV(
        new THREE.CylinderGeometry(r, r, end ? 0.16 : 0.052, 48)
          .rotateZ(Math.PI / 2)
          .translate(px, y, z),
      ),
    );
  }
  for (let k = 0; k < 24; k++) {
    const a = (k * Math.PI) / 12;
    const py = y + Math.cos(a) * (radius - 0.1);
    const pz = z + Math.sin(a) * (radius - 0.1);
    put(jacket, bar(v(front - 0.14, py, pz), v(front - 0.07, py, pz), 0.052, 6));
  }
  // Air grille with raised rim and mounting plate.
  const ax = front - 1.64;
  line(black, 0.36, v(ax, y, z), v(ax + 0.06, y, z));
  put(
    kit.steel,
    new THREE.TorusGeometry(0.37, 0.039, 8, 32).rotateY(Math.PI / 2).translate(ax, y, z),
  );
  for (let i = -4; i <= 4; i++)
    put(
      kit.steel,
      box(0.025, 0.024, 2 * Math.sqrt(0.345 ** 2 - (i * 0.067) ** 2), ax - 0.016, y + i * 0.067, z),
    );
  // Feed and condensate runs, two isolation valves and pressure gauges.
  for (const sign of [-1, 1]) {
    const px = x + sign * 1.9;
    line(
      frame,
      0.088,
      v(px, y, z + 0.95),
      v(px, y, z + 1.66),
      v(px, 0.55, z + 1.66),
      v(px, 0.55, z + 0.55),
    );
    valve(px, y, z + 1.59);
    line(jacket, 0.041, v(px, y + 1, z), v(px, y + 1.92, z));
    line(black, 0.192, v(px, y + 1.91, z - 0.06), v(px, y + 1.91, z + 0.07));
    line(dial, 0.16, v(px, y + 1.91, z + 0.07), v(px, y + 1.91, z + 0.085));
    line(black, 0.012, v(px, y + 1.91, z + 0.09), v(px + 0.088 * sign, y + 2.0, z + 0.09));
    for (let k = 0; k < 6; k++)
      put(jacket, box(0.06, 0.025, 0.18, px - 0.22 + 0.09 * k, 0.19, z + 1.17));
  }
  line(
    jacket,
    0.065,
    v(x - 2.2, 0.55, z + 1.66),
    v(x + 5, 0.55, z + 1.66),
    v(x + 5, 0.55, z - 5),
    v(x + 5, 3.4, z - 5),
  );
  line(
    red,
    0.064,
    v(front - 0.8, y, z - 0.63),
    v(front - 0.8, y, z - 1.73),
    v(front - 0.8, 0.48, z - 1.73),
    v(x + 6, 0.48, z - 1.73),
  );
  line(kit.steel, 0.14, v(x, y + 1.8, z), v(x, y + 2.2, z));
  valve(x, y + 2.3, z);
  // Access stairs, chequer plate and guard rail on the service side.
  const deckZ = z - 2.25;
  put(frame, box(length + 1, 0.18, 1.25, x, 2.27, deckZ));
  for (let i = 0; i <= 6; i++) {
    const px = front - 0.38 + (i * (length + 0.76)) / 6;
    put(yellow, box(0.055, 1.1, 0.055, px, 2.45, deckZ - 0.59));
    if (i % 2 === 0) put(frame, box(0.11, 2.27, 0.11, px, 0, deckZ - 0.54));
  }
  for (const py of [2.99, 3.53]) put(yellow, box(length + 0.84, 0.055, 0.055, x, py, deckZ - 0.59));
  for (let i = 0; i < 12; i++)
    put(kit.steel, box(0.3, 0.082, 1.1, front - 3.88 + i * 0.3, 0.3 + i * 0.18, deckZ));
  for (const side of [-1, 1]) {
    const pz = deckZ + side * 0.53;
    for (const lift of [0, 1.05])
      line(
        lift ? yellow : frame,
        lift ? 0.037 : 0.085,
        v(front - 4.04, 0.2 + lift, pz),
        v(front - 0.38, 2.42 + lift, pz),
      );
    for (let i = 0; i <= 3; i++)
      put(yellow, box(0.055, 1.08, 0.055, front - 4 + i * 1.2, 0.2 + i * 0.73, pz));
  }
  // Front cabinet with a recessed display and individual pilot lights.
  const cx = front - 1.27;
  put(dial, box(0.6, 1.13, 0.44, cx, 0.97, z + 0.9));
  put(frame, box(0.51, 0.29, 0.037, cx, 1.67, z + 1.13));
  put(kit.iron, box(0.16, 0.87, 0.16, cx, 0.15, z + 0.9));
  for (let i = 0; i < 3; i++)
    line(
      i === 0 ? red : i === 1 ? yellow : frame,
      0.045,
      v(cx - 0.17 + i * 0.17, 1.41, z + 1.12),
      v(cx - 0.17 + i * 0.17, 1.41, z + 1.18),
    );
}
