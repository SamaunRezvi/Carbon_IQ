import * as THREE from "three";
import { fbm } from "../twin/noise";
import { between, rng } from "../twin/random";

/**
 * Painted textures for what no photograph at hand shows: the ash over a kiln's top, bricks set
 * in the trench, green bricks stacked to dry, fired bricks stacked for sale and a puff of smoke.
 * Brick sizes follow the traditional Bangladeshi brick, 9.5 by 3.75 by 2.75 inches (Brick
 * Sector Roadmap 2019-2030), drawn at about 1 metre a tile.
 */

/** Metres covered by one tile of each painted texture. */
export const PAINT_TILE = 1;

function canvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const ctx = c.getContext("2d");
  if (ctx === null) throw new Error("2D canvas is not available");
  return [c, ctx];
}

function finish(c: HTMLCanvasElement, colour: boolean, wrap = true): THREE.CanvasTexture {
  const t = new THREE.CanvasTexture(c);
  if (wrap) {
    t.wrapS = THREE.RepeatWrapping;
    t.wrapT = THREE.RepeatWrapping;
  }
  t.colorSpace = colour ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  t.anisotropy = 8;
  return t;
}

const rgb = (r: number, g: number, b: number, a = 1): string =>
  `rgba(${String(Math.round(r))},${String(Math.round(g))},${String(Math.round(b))},${String(a)})`;

/** A brick's long side, short side and height in metres. */
const BRICK = { long: 0.241, short: 0.095, high: 0.07 } as const;

/**
 * Ash and dust over the kiln's top: the bricks in the trench are covered with brick and earth to
 * keep the heat in (World Bank 2011, section 3.1), and coal dust gathers round the holes.
 */
export function ashTexture(seed: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  // The broad patches are worked out on a small grid and smoothed up to full size.
  const low = 128;
  const [lc, lctx] = canvas(low);
  const img = lctx.createImageData(low, low);
  for (let y = 0; y < low; y += 1) {
    for (let x = 0; x < low; x += 1) {
      const u = x / low;
      const v = y / low;
      const n = tile(u, v, 5, seed);
      const coal = Math.max(0, tile(u, v, 3, seed + 3) - 0.56) * 3.2;
      const base = 96 + n * 80;
      const i = (y * low + x) * 4;
      img.data[i] = base * (1 - coal * 0.7) + 6;
      img.data[i + 1] = base * 0.93 * (1 - coal * 0.72);
      img.data[i + 2] = base * 0.86 * (1 - coal * 0.7);
      img.data[i + 3] = 255;
    }
  }
  lctx.putImageData(img, 0, 0);
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(lc, 0, 0, size, size);
  // Grain of the ash itself.
  for (let k = 0; k < 9000; k += 1) {
    const v = between(r, 0, 1) < 0.5 ? 0 : 255;
    ctx.fillStyle = rgb(v, v, v, between(r, 0.04, 0.12));
    ctx.fillRect(between(r, 0, size), between(r, 0, size), 1.5, 1.5);
  }
  // Broken brick and clinker scattered in the ash.
  for (let k = 0; k < 110; k += 1) {
    const x = between(r, 0, size);
    const y = between(r, 0, size);
    const s = between(r, 2, 9);
    const red = r() < 0.6;
    ctx.fillStyle = red
      ? rgb(between(r, 120, 150), between(r, 70, 85), between(r, 55, 65), 0.45)
      : rgb(between(r, 45, 60), between(r, 43, 55), between(r, 40, 50), 0.4);
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(between(r, 0, Math.PI));
    ctx.fillRect(-s, -s * 0.5, s * 2, s);
    ctx.restore();
  }
  return finish(c, true);
}

/** Noise that tiles across u and v, from four corners of a wrapped field. */
function tile(u: number, v: number, scale: number, seed: number): number {
  const a = fbm(u * scale, v * scale, 4, seed);
  const b = fbm((u - 1) * scale, v * scale, 4, seed);
  const c = fbm(u * scale, (v - 1) * scale, 4, seed);
  const d = fbm((u - 1) * scale, (v - 1) * scale, 4, seed);
  return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
}

export type Fired = "green" | "fired";

function brickColour(r: () => number, state: Fired): [number, number, number] {
  if (state === "green") {
    const v = between(r, 150, 185);
    return [v, v * 0.86, v * 0.7];
  }
  // Fired bricks range from orange through red to the dark, overburnt ones near the fire.
  const k = r();
  if (k < 0.12) return [between(r, 70, 95), between(r, 35, 45), between(r, 32, 40)];
  if (k < 0.3) return [between(r, 185, 205), between(r, 95, 115), between(r, 55, 70)];
  return [between(r, 140, 175), between(r, 55, 75), between(r, 38, 50)];
}

/**
 * Bricks set on edge in the trench, seen from above: rows of narrow tops with the gaps the
 * fire draws through.
 */
export function settingTexture(seed: number, state: Fired): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  const px = size / PAINT_TILE;
  ctx.fillStyle = rgb(28, 22, 18);
  ctx.fillRect(0, 0, size, size);
  const row = BRICK.long + 0.02;
  const pitch = BRICK.high + 0.035;
  for (let y = 0; y < PAINT_TILE; y += row) {
    for (let x = 0; x < PAINT_TILE; x += pitch) {
      const [cr, cg, cb] = brickColour(r, state);
      ctx.fillStyle = rgb(cr, cg, cb);
      ctx.fillRect(x * px, y * px, BRICK.high * px, BRICK.long * px);
      ctx.fillStyle = rgb(0, 0, 0, between(r, 0.05, 0.25));
      ctx.fillRect(x * px, (y + BRICK.long * 0.6) * px, BRICK.high * px, BRICK.long * 0.4 * px);
    }
  }
  return finish(c, true);
}

/**
 * Green bricks stacked to dry in the sun, seen from the side: courses alternate between long
 * faces with narrow gaps and brick ends with wide gaps, so air passes through.
 */
export function hackTexture(seed: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  const px = size / PAINT_TILE;
  ctx.fillStyle = rgb(30, 26, 22);
  ctx.fillRect(0, 0, size, size);
  const course = BRICK.high + 0.006;
  let n = 0;
  for (let y = 0; y < PAINT_TILE - 1e-6; y += course) {
    const ends = n % 2 === 1;
    const w = ends ? BRICK.short : BRICK.long;
    const gap = ends ? 0.09 : 0.03;
    const shift = ends ? (n % 4 === 1 ? 0 : (w + gap) / 2) : 0;
    for (let x = -shift; x < PAINT_TILE; x += w + gap) {
      const [cr, cg, cb] = brickColour(r, "green");
      ctx.fillStyle = rgb(cr, cg, cb);
      ctx.fillRect(x * px, y * px, w * px, BRICK.high * px);
      // The lower edge stays damp and darker for longer.
      ctx.fillStyle = rgb(60, 45, 30, 0.18);
      ctx.fillRect(x * px, (y + BRICK.high * 0.7) * px, w * px, BRICK.high * 0.3 * px);
    }
    n += 1;
  }
  return finish(c, true);
}

/** Fired bricks stacked tightly for sale, ends outward. */
export function stackTexture(seed: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  const px = size / PAINT_TILE;
  ctx.fillStyle = rgb(45, 28, 22);
  ctx.fillRect(0, 0, size, size);
  const course = BRICK.high + 0.008;
  for (let y = 0; y < PAINT_TILE - 1e-6; y += course) {
    for (let x = 0; x < PAINT_TILE; x += BRICK.short + 0.008) {
      const [cr, cg, cb] = brickColour(r, "fired");
      ctx.fillStyle = rgb(cr, cg, cb);
      ctx.fillRect(x * px, y * px, BRICK.short * px, BRICK.high * px);
      ctx.fillStyle = rgb(255, 230, 200, between(r, 0, 0.12));
      ctx.fillRect(x * px, y * px, BRICK.short * px, BRICK.high * 0.25 * px);
    }
  }
  return finish(c, true);
}

/** Bricks laid flat on the ground in rows to dry before stacking, seen from above. */
export function mouldedTexture(seed: number): THREE.CanvasTexture {
  const size = 512;
  const [c, ctx] = canvas(size);
  const r = rng(seed);
  const px = size / PAINT_TILE;
  ctx.clearRect(0, 0, size, size);
  for (let y = 0.02; y < PAINT_TILE; y += BRICK.short + 0.05) {
    for (let x = 0.02; x < PAINT_TILE; x += BRICK.long + 0.03) {
      const [cr, cg, cb] = brickColour(r, "green");
      ctx.fillStyle = rgb(cr * 1.05, cg * 1.05, cb * 1.05);
      ctx.fillRect(x * px, y * px, BRICK.long * px, BRICK.short * px);
      // The frog, the hollow pressed into the top by the mould.
      ctx.fillStyle = rgb(0, 0, 0, 0.12);
      ctx.fillRect((x + 0.05) * px, (y + 0.025) * px, (BRICK.long - 0.1) * px, 0.045 * px);
    }
  }
  return finish(c, true);
}

/** One soft puff of smoke on a clear card, white; colour and light are added when drawn. */
export function puffTexture(seed: number): THREE.CanvasTexture {
  const size = 128;
  const [c, ctx] = canvas(size);
  const img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      const u = (x + 0.5) / size - 0.5;
      const v = (y + 0.5) / size - 0.5;
      const d = Math.hypot(u, v) * 2;
      const n = fbm(x / 22, y / 22, 5, seed);
      const edge = 1 - smoothstep(0.35 + n * 0.3, 1, d);
      const a = Math.max(0, edge * (0.55 + n * 0.75) - 0.08);
      const i = (y * size + x) * 4;
      img.data[i] = 255;
      img.data[i + 1] = 255;
      img.data[i + 2] = 255;
      img.data[i + 3] = Math.round(Math.min(1, a) * 255);
    }
  }
  ctx.putImageData(img, 0, 0);
  return finish(c, false, false);
}

function smoothstep(a: number, b: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
