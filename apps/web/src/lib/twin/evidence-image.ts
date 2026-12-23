import { EVIDENCE_BACKGROUND, HEIGHT_SCALE } from "./evidence";

const load = (src: string): Promise<HTMLImageElement> =>
  new Promise((resolve, reject) => {
    const image = new Image();
    image.onload = () => {
      resolve(image);
    };
    image.onerror = () => {
      reject(new Error("The view could not be read"));
    };
    image.src = src;
  });

/**
 * The evidence view as a PNG for an audit file: the scene, then a strip that names the plot,
 * the height scale, what is measured and what is drawn, and the data set.
 */
export async function evidenceImage(
  shot: string,
  lines: readonly string[],
  tallest: number,
): Promise<Blob | null> {
  const scene = await load(shot);
  const width = scene.naturalWidth;
  const top = scene.naturalHeight;
  // Text grows with the picture, so a capture from a sharp screen stays legible.
  const unit = Math.max(width / 900, 1);
  const line = 20 * unit;
  const pad = 16 * unit;
  const fonts = {
    title: `bold ${String(15 * unit)}px 'Times New Roman', Tinos, 'Noto Serif Bengali', serif`,
    body: `${String(13 * unit)}px 'Times New Roman', Tinos, 'Noto Serif Bengali', serif`,
  };
  const canvas = document.createElement("canvas");
  const g = canvas.getContext("2d");
  if (g === null) return null;

  // Long lines, such as the source with its link, wrap at word breaks to fit the picture.
  const wrap = (text: string, font: string): string[] => {
    g.font = font;
    const out: string[] = [];
    let current = "";
    for (const word of text.split(" ")) {
      const next = current === "" ? word : `${current} ${word}`;
      if (current !== "" && g.measureText(next).width > width - pad * 2) {
        out.push(current);
        current = word;
      } else {
        current = next;
      }
    }
    if (current !== "") out.push(current);
    return out;
  };
  const rows = lines.flatMap((text, i) =>
    wrap(text, i === 0 ? fonts.title : fonts.body).map((t) => ({ t, title: i === 0 })),
  );
  const strip = pad * 2 + line * (rows.length + 1.8);
  canvas.width = width;
  canvas.height = top + strip;
  g.fillStyle = EVIDENCE_BACKGROUND;
  g.fillRect(0, 0, width, top);
  g.drawImage(scene, 0, 0);
  g.fillStyle = "#ffffff";
  g.fillRect(0, top, width, strip);

  g.fillStyle = "#16241c";
  let y = top + pad + line * 0.8;
  for (const row of rows) {
    g.font = row.title ? fonts.title : fonts.body;
    g.fillText(row.t, pad, y);
    y += line;
  }

  // Height scale, as drawn in the scene: a label, the low end, the bar, the high end.
  y += line * 0.2;
  g.font = fonts.body;
  let x = pad;
  for (const text of ["Stem height", "0 m"]) {
    g.fillText(text, x, y);
    x += g.measureText(text).width + 8 * unit;
  }
  const bar = Math.min(width * 0.35, 300 * unit);
  const barTop = y - 9 * unit;
  const gradient = g.createLinearGradient(x, 0, x + bar, 0);
  HEIGHT_SCALE.forEach((c, i) => {
    gradient.addColorStop(i / (HEIGHT_SCALE.length - 1), c);
  });
  g.fillStyle = gradient;
  g.fillRect(x, barTop, bar, 9 * unit);
  g.fillStyle = "#16241c";
  g.fillText(`${tallest.toFixed(1)} m`, x + bar + 8 * unit, y);

  return new Promise((resolve) => {
    canvas.toBlob(resolve, "image/png");
  });
}

/** Hand a file to the browser to save. */
export function save(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, 1000);
}
