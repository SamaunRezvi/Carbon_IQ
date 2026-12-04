import {
  CanvasTexture,
  ClampToEdgeWrapping,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";
import { fbm, noise2 } from "./noise";
import { between, rng } from "./random";

/** Blends four shifted copies so the pattern repeats without a visible seam. */
function tile(fn: (u: number, v: number) => number, u: number, v: number): number {
  return (
    fn(u, v) * (1 - u) * (1 - v) +
    fn(u - 1, v) * u * (1 - v) +
    fn(u, v - 1) * (1 - u) * v +
    fn(u - 1, v - 1) * u * v
  );
}

function canvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = width;
  c.height = height;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  return [c, ctx];
}

function finish(c: HTMLCanvasElement, colour: boolean): Texture {
  const t = new CanvasTexture(c);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  if (colour) t.colorSpace = SRGBColorSpace;
  return t;
}

/** Grey estuarine mud with wetter, darker patches and fine grit. Also returns a bump map. */
export function mud(): { map: Texture; bump: Texture } {
  const size = 512;
  const [c, ctx] = canvas(size, size);
  const [b, bctx] = canvas(size, size);
  const img = ctx.createImageData(size, size);
  const bump = bctx.createImageData(size, size);
  const r = rng(7);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      // Tileable by sampling noise on a torus-like wrap.
      const u = x / size;
      const v = y / size;
      const n = tile(
        (a, c2) => fbm(a * 8, c2 * 8, 5, 3) * 0.6 + fbm(a * 32, c2 * 32, 3, 9) * 0.4,
        u,
        v,
      );
      const wet = tile((a, c2) => fbm(a * 3, c2 * 3, 3, 21), u, v);
      const grit = r() * 0.08;
      const shade = 0.55 + (n - 0.5) * 0.5 - (wet > 0.55 ? (wet - 0.55) * 0.9 : 0) + grit;
      const i = (y * size + x) * 4;
      img.data[i] = Math.round(112 * shade);
      img.data[i + 1] = Math.round(100 * shade);
      img.data[i + 2] = Math.round(78 * shade);
      img.data[i + 3] = 255;
      const h = Math.round(255 * (n * 0.8 + grit));
      bump.data[i] = h;
      bump.data[i + 1] = h;
      bump.data[i + 2] = h;
      bump.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  bctx.putImageData(bump, 0, 0);
  return { map: finish(c, true), bump: finish(b, false) };
}

/** Bark with long vertical fissures. Drawn in grey so each species can tint it. */
export function bark(): Texture {
  const w = 256;
  const h = 512;
  const [c, ctx] = canvas(w, h);
  const img = ctx.createImageData(w, h);
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const u = x / w;
      const fissure = Math.abs(
        Math.sin(u * Math.PI * 14 + tile((a, c2) => fbm(a * 6, c2 * 2, 3, 5), u, y / h) * 5),
      );
      const grain = tile((a, c2) => fbm(a * 20, c2 * 60, 3, 11), u, y / h);
      const v =
        0.55 + grain * 0.35 - (fissure < 0.18 ? 0.35 : 0) + noise2(x * 0.7, y * 0.7, 2) * 0.06;
      const i = (y * w + x) * 4;
      const g = Math.round(Math.min(1, Math.max(0, v)) * 255);
      img.data[i] = g;
      img.data[i + 1] = g;
      img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(c, true);
}

/** A cluster of small oval leaves on transparent ground. Tinted per species and per cluster. */
export function leaves(): Texture {
  const size = 256;
  const [c, ctx] = canvas(size, size);
  const r = rng(11);
  ctx.clearRect(0, 0, size, size);
  for (let i = 0; i < 170; i += 1) {
    const angle = between(r, 0, Math.PI * 2);
    const dist = Math.pow(r(), 0.6) * size * 0.44;
    const x = size / 2 + Math.cos(angle) * dist;
    const y = size / 2 + Math.sin(angle) * dist;
    const length = between(r, 16, 30);
    const light = Math.round(between(r, 120, 225));
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(between(r, 0, Math.PI * 2));
    ctx.fillStyle = `rgb(${String(light - 20)}, ${String(light)}, ${String(light - 40)})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, length / 2, length / 5, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(60, 70, 40, 0.5)`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-length / 2, 0);
    ctx.lineTo(length / 2, 0);
    ctx.stroke();
    ctx.restore();
  }
  const t = finish(c, true);
  t.wrapS = ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  return t;
}

/** Red and white bands of a 2 m surveyor's ranging pole, one band every 0.5 m. */
export function pole(): Texture {
  const [c, ctx] = canvas(8, 64);
  for (let i = 0; i < 4; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? "#c8352b" : "#f2efe6";
    ctx.fillRect(0, i * 16, 8, 16);
  }
  return finish(c, true);
}
