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
 * Photographed textures for the emission views, from Poly Haven (CC0). Sources and checksums are
 * in public/emissions/CREDITS.txt; the sky, leaves and bark are the twin's (public/twin/CREDITS.txt).
 */
export interface KilnAssets {
  readonly sky: Texture;
  readonly brick: { readonly map: Texture; readonly normal: Texture };
  readonly ground: { readonly map: Texture; readonly normal: Texture; readonly rough: Texture };
  /** The twin's photographed leaves and bark, for the trees of the countryside. */
  readonly leaves: HTMLImageElement;
  readonly bark: { readonly map: Texture; readonly normal: Texture };
}

/** Metres covered by one tile of the brick photo (about five bricks across, 14 courses). */
export const BRICK_TILE = 1.2;
/** Metres covered by one tile of the ground photo. */
export const GROUND_TILE = 3;

async function texture(loader: TextureLoader, path: string, colour: boolean): Promise<Texture> {
  const t = await loader.loadAsync(path);
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  t.colorSpace = colour ? SRGBColorSpace : NoColorSpace;
  return t;
}

const loaded = new Map<string, Promise<Texture>>();
const loader = new TextureLoader();

/** Each file loads once per page, whichever view asks first; a failed load is tried again. */
function load(path: string, colour: boolean): Promise<Texture> {
  const known = loaded.get(path);
  if (known !== undefined) return known;
  const next = texture(loader, path, colour).catch((error: unknown) => {
    loaded.delete(path);
    throw error;
  });
  loaded.set(path, next);
  return next;
}

let leaves: Promise<HTMLImageElement> | null = null;

function leafSheet(): Promise<HTMLImageElement> {
  if (leaves !== null) return leaves;
  const next = new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = "async";
    img.onload = () => {
      resolve(img);
    };
    img.onerror = () => {
      reject(new Error("could not load leaves.webp"));
    };
    img.src = "/twin/leaves.webp";
  });
  next.catch(() => {
    leaves = null;
  });
  leaves = next;
  return next;
}

/** Loads once per page; every kiln shown shares the same textures. */
export async function loadKilnAssets(): Promise<KilnAssets> {
  const [sky, brick, brickNormal, ground, groundNormal, groundRough, sheet, bark, barkNormal] =
    await Promise.all([
      load("/twin/sky.webp", true),
      load("/emissions/brick.webp", true),
      load("/emissions/brick-normal.webp", false),
      load("/emissions/ground.webp", true),
      load("/emissions/ground-normal.webp", false),
      load("/emissions/ground-rough.webp", false),
      leafSheet(),
      load("/twin/bark.webp", true),
      load("/twin/bark-normal.webp", false),
    ]);
  sky.mapping = EquirectangularReflectionMapping;
  sky.wrapS = ClampToEdgeWrapping;
  sky.wrapT = ClampToEdgeWrapping;
  sky.anisotropy = 1;
  return {
    sky,
    brick: { map: brick, normal: brickNormal },
    ground: { map: ground, normal: groundNormal, rough: groundRough },
    leaves: sheet,
    bark: { map: bark, normal: barkNormal },
  };
}

/** The rice field adds the twin's wet mud and a cracked, dried mud. */
export interface PaddyAssets extends KilnAssets {
  readonly mud: { readonly map: Texture; readonly normal: Texture; readonly rough: Texture };
  readonly cracked: { readonly map: Texture; readonly normal: Texture };
}

/** Metres covered by one tile of the wet and the cracked mud. */
export const MUD_TILE = 2.5;

export async function loadPaddyAssets(): Promise<PaddyAssets> {
  const [base, mud, mudNormal, mudRough, cracked, crackedNormal] = await Promise.all([
    loadKilnAssets(),
    load("/twin/mud.webp", true),
    load("/twin/mud-normal.webp", false),
    load("/twin/mud-rough.webp", false),
    load("/emissions/cracked.webp", true),
    load("/emissions/cracked-normal.webp", false),
  ]);
  return {
    ...base,
    mud: { map: mud, normal: mudNormal, rough: mudRough },
    cracked: { map: cracked, normal: crackedNormal },
  };
}
