import {
  CanvasTexture,
  ClampToEdgeWrapping,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
} from "three";
import { LEAF_BOXES } from "./assets";
import { fbm } from "./noise";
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

/** Draws one photographed leaf with its stalk at the origin, pointing along angle a. */
function placeLeaf(
  ctx: CanvasRenderingContext2D,
  sheet: HTMLImageElement,
  box: readonly [number, number, number, number],
  a: number,
  length: number,
  narrow: number,
): void {
  const [bx, by, bw, bh] = box;
  const width = (length * bw * narrow) / bh;
  ctx.save();
  ctx.rotate(a + Math.PI / 2);
  ctx.drawImage(sheet, bx, by, bw, bh, -width / 2, -length, width, length);
  ctx.restore();
}

/**
 * A spray of real leaves on transparent ground: a few shoots from one stem with the leaves
 * crowded towards the shoot tips, as on most mangroves. Narrow suits Sonneratia apetala.
 */
export function leafSpray(
  sheet: HTMLImageElement,
  shape: "narrow" | "broad",
  /** Pixels per layout unit: 2 draws the same spray at 1024 px, sharp enough up close. */
  scale = 1,
): Texture {
  const size = 512;
  const [c, ctx] = canvas(size * scale, size * scale);
  ctx.scale(scale, scale);
  ctx.imageSmoothingQuality = "high";
  const r = rng(shape === "narrow" ? 11 : 12);
  const narrow = shape === "narrow" ? 0.42 : 0.85;
  const pick = (): readonly [number, number, number, number] =>
    LEAF_BOXES[Math.floor(r() * LEAF_BOXES.length)] ?? [0, 0, 1, 1];
  const shoots = 9;
  for (let s = 0; s < shoots; s += 1) {
    const base = { x: size / 2 + between(r, -20, 20), y: size * 0.98 };
    // Shoot tips spread over the upper part of the card, kept off its edges.
    const toward = -Math.PI / 2 + ((s + 0.5) / shoots - 0.5) * 2.6 + between(r, -0.12, 0.12);
    const spread = between(r, 140, 185);
    const tipX = size / 2 + Math.cos(toward) * spread;
    const tipY = size * 0.46 + Math.sin(toward) * spread;
    const bow = between(r, -40, 40);
    const dx = tipX - base.x;
    const dy = tipY - base.y;
    const len = Math.hypot(dx, dy);
    const point = (t: number): { x: number; y: number; a: number } => {
      const curve = Math.sin(Math.PI * t) * bow;
      const slope = Math.cos(Math.PI * t) * Math.PI * bow;
      return {
        x: base.x + dx * t + (-dy / len) * curve,
        y: base.y + dy * t + (dx / len) * curve,
        a: Math.atan2(dy + (dx / len) * slope, dx + (-dy / len) * slope),
      };
    };
    ctx.strokeStyle = "rgba(88, 74, 52, 0.95)";
    ctx.lineCap = "round";
    for (let i = 0; i < 12; i += 1) {
      const p0 = point(i / 12);
      const p1 = point((i + 1) / 12);
      ctx.lineWidth = 4.5 - i * 0.3;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
      ctx.stroke();
    }
    // Pairs along the outer part of the shoot, then a rosette at the tip.
    const pairs = 6;
    for (let i = 0; i < pairs; i += 1) {
      const p = point(0.45 + (i / pairs) * 0.5);
      const length = between(r, 56, 74) * (0.85 + i * 0.05);
      for (const side of [-1, 1]) {
        ctx.save();
        ctx.translate(p.x, p.y);
        placeLeaf(
          ctx,
          sheet,
          pick(),
          p.a + side * between(r, 0.6, 1.1),
          length,
          narrow * between(r, 0.75, 1.05),
        );
        ctx.restore();
      }
    }
    const tip = point(1);
    for (let k = 0; k < 8; k += 1) {
      ctx.save();
      ctx.translate(tip.x, tip.y);
      placeLeaf(
        ctx,
        sheet,
        pick(),
        tip.a + between(r, -1.3, 1.3),
        between(r, 60, 78),
        narrow * between(r, 0.7, 1.05),
      );
      ctx.restore();
    }
  }
  const t = finish(c, true);
  t.wrapS = ClampToEdgeWrapping;
  t.wrapT = ClampToEdgeWrapping;
  return t;
}

/** One fallen leaf, yellowed and browned, for the litter on the mud. */
export function fallenLeaf(sheet: HTMLImageElement): Texture {
  const [c, ctx] = canvas(128, 128);
  ctx.translate(64 - 30, 64 + 30);
  placeLeaf(ctx, sheet, LEAF_BOXES[1] ?? [0, 0, 1, 1], -Math.PI / 4, 118, 0.9);
  ctx.globalCompositeOperation = "source-atop";
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = "rgba(122, 84, 38, 0.6)";
  ctx.fillRect(0, 0, 128, 128);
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
