import {
  ClampToEdgeWrapping,
  EquirectangularReflectionMapping,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  type Texture,
  TextureLoader,
} from "three";

/**
 * Photographed textures and sky from Poly Haven (CC0), compressed for the web. The source files
 * and checksums are listed in public/twin/CREDITS.txt.
 */
export interface Assets {
  readonly sky: Texture;
  readonly mud: { readonly map: Texture; readonly normal: Texture; readonly rough: Texture };
  readonly bark: { readonly map: Texture; readonly normal: Texture };
  /** Eight photographed leaves on a transparent sheet. */
  readonly leaves: HTMLImageElement;
}

/** Where the sun sits in the sky photo, as u and v of the image (v from the top). */
export const SKY_SUN = { u: 0.6016, v: 0.235 } as const;

/** Pixel boxes of the separate leaves in leaves.webp: x, y, width, height. Each points up. */
export const LEAF_BOXES: readonly (readonly [number, number, number, number])[] = [
  [17, 21, 131, 400],
  [169, 21, 176, 380],
  [711, 21, 124, 402],
  [370, 33, 124, 337],
  [530, 51, 134, 320],
  [222, 591, 141, 433],
  [433, 618, 142, 406],
  [18, 645, 168, 379],
];

const BASE = "/twin/";
let pending: Promise<Assets> | null = null;

function image(name: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error(`could not load ${name}`));
    };
    img.src = BASE + name;
  });
}

async function texture(loader: TextureLoader, name: string, colour: boolean): Promise<Texture> {
  const t = await loader.loadAsync(BASE + name);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  return t;
}

/** Loads once per page and is shared by every plot shown, so changing plot costs nothing. */
export function loadAssets(small: boolean): Promise<Assets> {
  if (pending !== null) return pending;
  const loader = new TextureLoader();
  pending = Promise.all([
    texture(loader, small ? "sky-small.webp" : "sky.webp", true),
    texture(loader, "mud.webp", true),
    texture(loader, "mud-normal.webp", false),
    texture(loader, "mud-rough.webp", false),
    texture(loader, "bark.webp", true),
    texture(loader, "bark-normal.webp", false),
    image("leaves.webp"),
  ]).then(([sky, mudMap, mudNormal, mudRough, barkMap, barkNormal, leaves]) => {
    sky.mapping = EquirectangularReflectionMapping;
    sky.wrapS = ClampToEdgeWrapping;
    sky.wrapT = ClampToEdgeWrapping;
    sky.anisotropy = 1;
    return {
      sky,
      mud: { map: mudMap, normal: mudNormal, rough: mudRough },
      bark: { map: barkMap, normal: barkNormal },
      leaves,
    };
  });
  pending.catch(() => {
    pending = null;
  });
  return pending;
}
