/** Real photographs of the survey areas, from Wikimedia Commons. They show the area, not a surveyed plot. */
export interface Place {
  readonly src: string;
  readonly place: string;
  readonly author: string;
  readonly licence: string;
  readonly page: string;
}

const BARGUNA = "Barguna";
const SA2 = "CC BY-SA 2.0";
const SA4 = "CC BY-SA 4.0";

export const PHOTOS = {
  guliakhali: {
    src: "/places/guliakhali.webp",
    place: "Guliakhali, Sitakunda",
    author: "Syed Sajidul Islam",
    licence: SA4,
    page: "https://commons.wikimedia.org/wiki/File:Guliakhali_mangrove_sea_beach.jpg",
  },
  barguna1: {
    src: "/places/barguna-1.webp",
    place: BARGUNA,
    author: "Saad Faruque",
    licence: SA2,
    page: "https://commons.wikimedia.org/wiki/File:Mangrove_Forest_in_Barguna,_Bangladesh.jpg",
  },
  barguna2: {
    src: "/places/barguna-2.webp",
    place: BARGUNA,
    author: "Saad Faruque",
    licence: SA2,
    page: "https://commons.wikimedia.org/wiki/File:Mangrove_Forest_in_Barguna,_Bangladesh_(2).jpg",
  },
  nijhum1: {
    src: "/places/nijhum-1.webp",
    place: "Nijhum Dwip",
    author: "Ashiq24",
    licence: SA4,
    page: "https://commons.wikimedia.org/wiki/File:Nijum_Dip_mangrove.jpg",
  },
  nijhum2: {
    src: "/places/nijhum-2.webp",
    place: "Nijhum Dwip",
    author: "Mghh49",
    licence: SA4,
    page: "https://commons.wikimedia.org/wiki/File:Mangrove_forest_at_nijhum_dwip.jpg",
  },
} as const satisfies Record<string, Place>;

/** Survey sites that have a real photograph of the same area. */
export const SITE_PHOTO: Readonly<Record<string, Place>> = {
  "Borguna East": PHOTOS.barguna1,
  "Borguna West": PHOTOS.barguna2,
  "Nijhum Dwip": PHOTOS.nijhum2,
  Sitakunda: PHOTOS.guliakhali,
};
