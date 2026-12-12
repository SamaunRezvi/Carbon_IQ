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
 * in public/emissions/CREDITS.txt; the sky is the twin's (public/twin/CREDITS.txt).
 */
export interface KilnAssets {
  readonly sky: Texture;
  readonly brick: { readonly map: Texture; readonly normal: Texture };
  readonly ground: { readonly map: Texture; readonly normal: Texture; readonly rough: Texture };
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

let pending: Promise<KilnAssets> | null = null;

/** Loads once per page; every kiln shown shares the same textures. */
export function loadKilnAssets(): Promise<KilnAssets> {
  if (pending !== null) return pending;
  const loader = new TextureLoader();
  pending = Promise.all([
    texture(loader, "/twin/sky.webp", true),
    texture(loader, "/emissions/brick.webp", true),
    texture(loader, "/emissions/brick-normal.webp", false),
    texture(loader, "/emissions/ground.webp", true),
    texture(loader, "/emissions/ground-normal.webp", false),
    texture(loader, "/emissions/ground-rough.webp", false),
  ])
    .then(([sky, brick, brickNormal, ground, groundNormal, groundRough]) => {
      sky.mapping = EquirectangularReflectionMapping;
      sky.wrapS = ClampToEdgeWrapping;
      sky.wrapT = ClampToEdgeWrapping;
      sky.anisotropy = 1;
      return {
        sky,
        brick: { map: brick, normal: brickNormal },
        ground: { map: ground, normal: groundNormal, rough: groundRough },
      };
    })
    .catch((error: unknown) => {
      // A failed load is tried again next time instead of being remembered.
      pending = null;
      throw error;
    });
  return pending;
}
