import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "C6·71: Evidence for Bangladesh's Carbon Future",
    short_name: "C6·71",
    description:
      "Carbon credits for Bangladesh, built from surveyed plots and counted at the lower bound.",
    start_url: "/",
    display: "standalone",
    background_color: "#f7f8f3",
    theme_color: "#0d3b26",
    icons: [
      { src: "/brand/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
