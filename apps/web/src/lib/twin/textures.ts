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

/** Turns a grey height image into a tangent-space normal map. */
function normalFrom(height: ImageData, strength: number): HTMLCanvasElement {
  const { width: w, height: h, data } = height;
  const [c, ctx] = canvas(w, h);
  const out = ctx.createImageData(w, h);
  const at = (x: number, y: number): number =>
    (data[(((y + h) % h) * w + ((x + w) % w)) * 4] ?? 0) / 255;
  for (let y = 0; y < h; y += 1) {
    for (let x = 0; x < w; x += 1) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const len = Math.hypot(dx, dy, 1);
      const i = (y * w + x) * 4;
      out.data[i] = Math.round(((-dx / len) * 0.5 + 0.5) * 255);
      out.data[i + 1] = Math.round(((-dy / len) * 0.5 + 0.5) * 255);
      out.data[i + 2] = Math.round((1 / len) * 255);
      out.data[i + 3] = 255;
    }
  }
  ctx.putImageData(out, 0, 0);
  return c;
}

/** Bark with long vertical fissures, in grey so each species can tint it, with its normal map. */
export function bark(): { map: Texture; normal: Texture } {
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
      const lichen = tile((a, c2) => fbm(a * 5, c2 * 9, 3, 31), u, y / h);
      const v =
        0.55 + grain * 0.35 - (fissure < 0.18 ? 0.35 : 0) + noise2(x * 0.7, y * 0.7, 2) * 0.06;
      const g = Math.min(1, Math.max(0, v));
      const i = (y * w + x) * 4;
      // Pale lichen patches are common on mangrove stems.
      const pale = lichen > 0.62 ? (lichen - 0.62) * 1.6 : 0;
      img.data[i] = Math.round(Math.min(1, g + pale * 0.3) * 255);
      img.data[i + 1] = Math.round(Math.min(1, g + pale * 0.32) * 255);
      img.data[i + 2] = Math.round(Math.min(1, g + pale * 0.22) * 255);
      img.data[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  return { map: finish(c, true), normal: finish(normalFrom(img, 3), false) };
}

function drawLeaf(
  ctx: CanvasRenderingContext2D,
  length: number,
  width: number,
  light: number,
  yellow: number,
): void {
  const grad = ctx.createLinearGradient(-length / 2, 0, length / 2, 0);
  const r = Math.round(light * (0.78 + yellow * 0.4));
  const g = Math.round(light);
  const b = Math.round(light * (0.62 - yellow * 0.3));
  grad.addColorStop(0, `rgb(${String(r - 25)}, ${String(g - 25)}, ${String(b - 20)})`);
  grad.addColorStop(1, `rgb(${String(r + 10)}, ${String(g + 10)}, ${String(b)})`);
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-length / 2, 0);
  ctx.quadraticCurveTo(0, -width, length / 2, 0);
  ctx.quadraticCurveTo(0, width, -length / 2, 0);
  ctx.fill();
  ctx.strokeStyle = "rgba(40, 50, 25, 0.45)";
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(-length / 2, 0);
  ctx.lineTo(length / 2, 0);
  ctx.stroke();
}

/**
 * A spray of leaves on transparent ground, tinted per species and per card. Narrow leaves suit
 * Sonneratia apetala, broad ones the rest.
 */
export function leaves(shape: "narrow" | "broad"): Texture {
  const size = 256;
  const [c, ctx] = canvas(size, size);
  const r = rng(shape === "narrow" ? 11 : 12);
  // Twigs first, so leaves sit on them.
  ctx.strokeStyle = "rgba(70, 60, 45, 0.9)";
  ctx.lineWidth = 2;
  for (let i = 0; i < 5; i += 1) {
    ctx.beginPath();
    ctx.moveTo(size / 2, size * 0.95);
    ctx.quadraticCurveTo(
      between(r, 40, 216),
      between(r, 90, 160),
      between(r, 20, 236),
      between(r, 20, 90),
    );
    ctx.stroke();
  }
  for (let i = 0; i < 150; i += 1) {
    const angle = between(r, 0, Math.PI * 2);
    const dist = Math.pow(r(), 0.55) * size * 0.44;
    const length = shape === "narrow" ? between(r, 22, 36) : between(r, 18, 30);
    const width = shape === "narrow" ? length * 0.16 : length * 0.32;
    ctx.save();
    ctx.translate(size / 2 + Math.cos(angle) * dist, size / 2 + Math.sin(angle) * dist);
    ctx.rotate(between(r, 0, Math.PI * 2));
    drawLeaf(ctx, length, width, between(r, 130, 230), r() < 0.06 ? between(r, 0.4, 1) : 0);
    ctx.restore();
  }
  const t = finish(c, true);
  t.wrapS = ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  return t;
}

/** One fallen leaf, for the litter on the mud. */
export function fallenLeaf(): Texture {
  const [c, ctx] = canvas(64, 64);
  ctx.translate(32, 32);
  ctx.rotate(0.6);
  drawLeaf(ctx, 52, 14, 170, 0.9);
  const t = finish(c, true);
  t.wrapS = ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  return t;
}

/** Small ripples for the water surface. */
export function waterNormals(): Texture {
  const size = 256;
  const [, ctx] = canvas(size, size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = x / size;
      const v = y / size;
      const h = tile((a, b2) => fbm(a * 6, b2 * 6, 4, 41), u, v);
      const i = (y * size + x) * 4;
      const g = Math.round(h * 255);
      img.data[i] = g;
      img.data[i + 1] = g;
      img.data[i + 2] = g;
      img.data[i + 3] = 255;
    }
  }
  return finish(normalFrom(img, 4), false);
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
