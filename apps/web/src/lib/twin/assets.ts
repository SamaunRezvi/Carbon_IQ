import {
  type BufferGeometry,
  ClampToEdgeWrapping,
  EquirectangularReflectionMapping,
  NoColorSpace,
  RepeatWrapping,
  SRGBColorSpace,
  Mesh,
  MeshStandardMaterial,
  type Texture,
  TextureLoader,
} from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { shadeFoliage } from "./coverage";

/** One scanned model variant: its mesh in its own coordinates and its material. */
export interface Piece {
  readonly geometry: BufferGeometry;
  readonly material: MeshStandardMaterial;
}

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
  /** Scanned plants and fallen wood for the ground layer, each in several variants. */
  readonly plants: {
    readonly fern: readonly Piece[];
    readonly grass: readonly Piece[];
    readonly deadwood: readonly Piece[];
  };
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

/**
 * The scanned grass is a bright spring green; grass on tidal flats in the dry season is a deeper,
 * duller olive green. Far tufts also keep their blades through the coverage step.
 */
function grassLook(material: MeshStandardMaterial): MeshStandardMaterial {
  material.color.setRGB(0.58, 0.7, 0.48);
  material.onBeforeCompile = shadeFoliage;
  return material;
}

/** The scanned branches are pale and dry; on tidal mud they are dark and wet. */
function deadwoodLook(material: MeshStandardMaterial): MeshStandardMaterial {
  material.color.setRGB(0.55, 0.5, 0.45);
  material.alphaTest = 0;
  return material;
}

async function model(loader: GLTFLoader, name: string): Promise<Piece[]> {
  const gltf = await loader.loadAsync(`${BASE}models/${name}.gltf`);
  const pieces: Piece[] = [];
  gltf.scene.traverse((o) => {
    if (o instanceof Mesh && o.material instanceof MeshStandardMaterial) {
      const material = o.material;
      // Cut-out rather than blending: no sorting problems among hundreds of copies.
      material.transparent = false;
      material.alphaTest = 0.5;
      material.depthWrite = true;
      pieces.push({ geometry: o.geometry as BufferGeometry, material });
    }
  });
  return pieces;
}

/**
 * Loads once per page and is shared by every plot shown, so changing plot costs nothing. Every
 * device gets the full sky: a phone held upright sees a narrow slice of it, which a smaller photo
 * would stretch into a blur.
 */
export function loadAssets(): Promise<Assets> {
  if (pending !== null) return pending;
  const loader = new TextureLoader();
  const gltf = new GLTFLoader();
  pending = Promise.all([
    texture(loader, "sky.webp", true),
    texture(loader, "mud.webp", true),
    texture(loader, "mud-normal.webp", false),
    texture(loader, "mud-rough.webp", false),
    texture(loader, "bark.webp", true),
    texture(loader, "bark-normal.webp", false),
    image("leaves.webp"),
    model(gltf, "fern_02"),
    model(gltf, "grass_medium_02"),
    model(gltf, "dry_branches_medium_01"),
  ]).then(([sky, mudMap, mudNormal, mudRough, barkMap, barkNormal, leaves, fern, grass, wood]) => {
    sky.mapping = EquirectangularReflectionMapping;
    sky.wrapS = ClampToEdgeWrapping;
    sky.wrapT = ClampToEdgeWrapping;
    sky.anisotropy = 1;
    return {
      sky,
      mud: { map: mudMap, normal: mudNormal, rough: mudRough },
      bark: { map: barkMap, normal: barkNormal },
      leaves,
      plants: {
        fern,
        grass: grass.map((p) => ({ ...p, material: grassLook(p.material) })),
        deadwood: wood.map((p) => ({ ...p, material: deadwoodLook(p.material) })),
      },
    };
  });
  pending.catch(() => {
    pending = null;
  });
  return pending;
}
