import * as THREE from "three";
import { between, rng } from "../twin/random";

/**
 * Rice plants. Near the camera each hill is drawn leaf by leaf; further off the crop is a canopy
 * surface with a painted leaf texture, as a rice field reads from a distance. Plant height,
 * leaf count and colour are drawn and change with the day of the season.
 */

/** Spacing of hills along and across the rows, in metres, drawn. */
export const HILL_STEP = { along: 0.2, across: 0.25 } as const;

/**
 * One hill of rice at a height of 1 m: a fan of narrow leaves rising from a tight base, the outer
 * ones arching over. Vertex colours darken towards the base, where the leaves shade each other.
 */
export function hillGeometry(seed: number, leaves: number): THREE.BufferGeometry {
  const r = rng(seed);
  const positions: number[] = [];
  const colours: number[] = [];
  const index: number[] = [];
  const segments = 5;
  for (let i = 0; i < leaves; i += 1) {
    const a = (i / leaves) * Math.PI * 2 + between(r, -0.3, 0.3);
    const lean = between(r, 0.025, 0.24);
    const length = between(r, 0.72, 1.05);
    const bend = between(r, 0.1, 0.46) * (0.35 + lean * 3);
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const base = out.clone().multiplyScalar(between(r, 0.004, 0.025));
    const shade = between(r, 0.86, 1.06);
    const start = positions.length / 3;
    for (let k = 0; k <= segments; k += 1) {
      const s = k / segments;
      const reach = length * (Math.sin(lean) * s + bend * s * s * 0.76);
      const rise = length * (Math.cos(lean) * s - bend * 0.95 * s * s * s);
      const centre = base.clone().addScaledVector(out, reach).setY(rise);
      const half = 0.019 * (0.8 + 0.27 * Math.sin(s * Math.PI) - 0.78 * s * s * s);
      const left = centre.clone().addScaledVector(side, half);
      const right = centre.clone().addScaledVector(side, -half);
      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
      const c = (0.12 + 1.08 * s) * shade;
      colours.push(c * (0.8 + s * 0.44), c, c * 0.45, c * 0.85, c * 0.92, c * 0.44);
    }
    for (let k = 0; k < segments; k += 1) {
      const v = start + k * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Three drooping heads of grain at the top of a 1 m hill. */
export function headGeometry(seed: number): THREE.BufferGeometry {
  const r = rng(seed);
  const positions: number[] = [];
  const index: number[] = [];
  const segments = 9;
  for (let i = 0; i < 3; i += 1) {
    const a = between(r, 0, Math.PI * 2);
    const out = new THREE.Vector3(Math.cos(a), 0, Math.sin(a));
    const side = new THREE.Vector3(-Math.sin(a), 0, Math.cos(a));
    const top = between(r, 0.88, 0.98);
    const start = positions.length / 3;
    for (let k = 0; k <= segments; k += 1) {
      const s = k / segments;
      // Up from the last leaf, then arching over under the weight of the grain.
      const centre = out
        .clone()
        .multiplyScalar(0.02 + s * 0.16)
        .setY(top + Math.sin(s * Math.PI * 0.8) * 0.08 - s * s * 0.16);
      const half = (k % 2 === 0 ? 0.013 : 0.028) * Math.sin(Math.PI * (0.15 + s * 0.85));
      const left = centre.clone().addScaledVector(side, half);
      const right = centre.clone().addScaledVector(side, -half);
      positions.push(left.x, left.y, left.z, right.x, right.y, right.z);
    }
    for (let k = 0; k < segments; k += 1) {
      const v = start + k * 2;
      index.push(v, v + 1, v + 2, v + 1, v + 3, v + 2);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

/** Leaves stir in the breeze: the higher a point on the plant, the further it moves. */
export function addSway(material: THREE.Material, time: { value: number }): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = time;
    shader.vertexShader = `uniform float uTime;\n${shader.vertexShader}`.replace(
      "#include <begin_vertex>",
      `#include <begin_vertex>
      #ifdef USE_INSTANCING
        vec3 hillAt = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
      #else
        vec3 hillAt = vec3(0.0);
      #endif
      float lift = transformed.y * transformed.y;
      float gust = 0.5 * sin(uTime * 1.6 + hillAt.x * 0.35 + hillAt.z * 0.2)
        + 0.5 * sin(uTime * 0.7 + hillAt.x * 0.09 - hillAt.z * 0.05);
      // Apply wind in field space even though each hill has a different yaw.
      vec3 wind=vec3(0.08+0.09*gust,0.0,0.035*gust);
      transformed += lift * transpose(mat3(instanceMatrix))*wind;
      float lod=1.0-smoothstep(15.0,30.0,length(cameraPosition-hillAt));
      transformed.xz*=lod;
      transformed.y*=0.52+0.48*lod;`,
    );
    shader.fragmentShader = shader.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
      outgoingLight += diffuseColor.rgb * (0.34 + 0.46 * pow(1.0-abs(dot(normal,normalize(vViewPosition))),2.0));
      #include <opaque_fragment>`,
    );
  };
  material.customProgramCacheKey = () => "rice-sway";
}

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  return [c, ctx];
}

/** Metres covered by one tile of the canopy texture. */
export const CANOPY_TILE = 1.6;

/**
 * The crop seen from above: thousands of leaf strokes. Each stroke's alpha is a random rank, so
 * the canopy can be drawn sparse (seedlings) or closed (a grown crop) from one texture.
 */
export function canopyTexture(seed: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = canvas(size, size);
  const r = rng(seed);
  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = "round";
  // Rows run across the tile, so the crop shows its planting lines from above.
  const rows = Math.round(CANOPY_TILE / HILL_STEP.across);
  for (let k = 0; k < 5200; k += 1) {
    const row = Math.floor(r() * rows);
    const y = ((row + 0.5) / rows) * size + between(r, -14, 14);
    const x = r() * size;
    const a = between(r, 0, Math.PI * 2);
    const len = between(r, 8, 26);
    const v = Math.round(between(r, 150, 255));
    const rank = between(r, 0.25, 1);
    ctx.strokeStyle = `rgba(${String(v)},${String(v)},${String(v)},${String(rank)})`;
    ctx.lineWidth = between(r, 2, 3.6);
    for (const dx of [-size, 0, size]) {
      for (const dy of [-size, 0, size]) {
        ctx.beginPath();
        ctx.moveTo(x + dx, y + dy);
        ctx.lineTo(x + dx + Math.cos(a) * len, y + dy + Math.sin(a) * len);
        ctx.stroke();
      }
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.RepeatWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  t.repeat.set(1 / CANOPY_TILE, 1 / CANOPY_TILE);
  return t;
}

/** The crop's edge seen from the side: stems and leaves, darker low down. */
export function stemTexture(seed: number): THREE.CanvasTexture {
  const w = 512;
  const h = 128;
  const [c, ctx] = canvas(w, h);
  const r = rng(seed);
  ctx.clearRect(0, 0, w, h);
  for (let k = 0; k < 900; k += 1) {
    const x = r() * w;
    const lean = between(r, -10, 10);
    const top = between(r, 0, h * 0.35);
    const g = ctx.createLinearGradient(0, h, 0, top);
    const v = Math.round(between(r, 170, 255));
    g.addColorStop(
      0,
      `rgba(${String(Math.round(v * 0.45))},${String(Math.round(v * 0.45))},${String(Math.round(v * 0.45))},1)`,
    );
    g.addColorStop(1, `rgba(${String(v)},${String(v)},${String(v)},${String(between(r, 0.5, 1))})`);
    ctx.strokeStyle = g;
    ctx.lineWidth = between(r, 1.5, 3);
    for (const dx of [-w, 0, w]) {
      ctx.beginPath();
      ctx.moveTo(x + dx, h);
      ctx.quadraticCurveTo(x + dx + lean * 0.3, h * 0.5, x + dx + lean, top);
      ctx.stroke();
    }
  }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = THREE.RepeatWrapping;
  t.wrapT = THREE.ClampToEdgeWrapping;
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 8;
  return t;
}

/** Feather the individual hills into a filtered canopy. Keep the transition
 * in world space and use derivatives to retire row detail below a pixel. */
export function addCover(
  material: THREE.Material,
  patch: THREE.Vector4,
  time: { value: number },
  channel: { value: number },
): void {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uPatch = { value: patch };
    shader.uniforms.uFieldTime = time;
    shader.uniforms.uChannel = channel;
    const varyings = `varying float vCover;
      varying vec2 vPlot;
    `;
    shader.vertexShader =
      "attribute float cover;\n" +
      varyings +
      shader.vertexShader.replace(
        "#include <fog_vertex>",
        `#include <fog_vertex>
        vCover=cover;
        vPlot=position.xz;`,
      );
    shader.fragmentShader =
      varyings +
      `uniform vec4 uPatch;
      uniform float uFieldTime;
      uniform float uChannel;
      float cropHash(vec2 p){
        vec3 q=fract(p.xyx*vec3(0.1031,0.0973,0.1099));
        q+=dot(q,q.yzx+33.33);
        return fract((q.x+q.y)*q.z);
      }
      float cropNoise(vec2 p){
        vec2 i=floor(p);
        vec2 f=smoothstep(0.0,1.0,fract(p));
        return mix(mix(cropHash(i),cropHash(i+vec2(1,0)),f.x),
                   mix(cropHash(i+vec2(0,1)),cropHash(i+1.0),f.x),f.y);
      }
    ` +
      shader.fragmentShader.replace(
        "#include <map_fragment>",
        `vec2 offset=vPlot-uPatch.xy;
      vec2 boundary=uPatch.xy+sign(offset)*uPatch.z;
      vec2 edge=abs(offset)*step(abs(boundary),vec2(uPatch.w-0.01));
      float outer=max(edge.x,edge.y)/uPatch.z;
      bool ours=max(abs(vPlot.x),abs(vPlot.y))<uPatch.w;
      float transition=ours?smoothstep(0.56,0.96,outer):1.0;
      float dist=length(vViewPosition);
      transition=max(transition,smoothstep(12.0,25.0,dist));
      float gust=sin(vPlot.x*0.6+vPlot.y*0.32+uFieldTime*1.6);
      float row=vPlot.y/0.25 + 0.08*gust+0.035*sin(vPlot.x*2.1);
      float rows=cos(row*6.283185)*(1.0-smoothstep(0.1,0.49,fwidth(row)));
      vec4 blades=texture2D(map,vMapUv);
      float grain=mix(0.86+0.66*blades.r,1.05,smoothstep(10.0,46.0,dist));
      float cloudy=cropNoise(vPlot*0.081+cropNoise(vPlot*0.18)*0.46);
      float mottled=cropNoise(vPlot*0.41)+cropNoise(vPlot*1.8)*0.66;
      float dense=cropNoise(vPlot*vec2(0.46,3.1));
      float patchy=(cloudy-0.5)*0.26+(mottled-0.83)*0.18+(dense-0.5)*0.16+0.13*rows;
      patchy+=gust*0.032*(1.0-smoothstep(8.0,46.0,dist));
      float shallow=1.0-abs(normalize(vViewPosition).y);
      float mature=smoothstep(0.72,1.0,vCover);
      diffuseColor.rgb *= grain*(0.63+patchy+mature*0.22)*vec3(1.04,1.02,0.62);
      float density=mix(vCover,1.0,shallow*0.5)+patchy*0.36;
      float inlet=abs(vPlot.y-uPatch.w+7.0);
      if(ours && uChannel>0.0 && vPlot.x+uPatch.w<16.0)transition*=smoothstep(uChannel-0.1,uChannel+0.08,inlet);
      diffuseColor.a=transition*clamp(density+rows*0.14,0.0,1.0);`,
      );
  };
  material.customProgramCacheKey = () => "rice-cover";
}

export function ringTexture(): THREE.CanvasTexture {
  const size = 64;
  const [c, ctx] = canvas(size, size);
  const g = ctx.createRadialGradient(size / 2, size / 2, size * 0.28, size / 2, size / 2, size / 2);
  g.addColorStop(0, "rgba(255,255,255,0)");
  g.addColorStop(0.55, "rgba(255,255,255,0.9)");
  g.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
