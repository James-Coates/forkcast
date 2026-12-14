import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Forkcast",
    short_name: "Forkcast",
    description: "Meals and the shopping list for our kitchen.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#FFF6EA",
    theme_color: "#C43228",
    icons: [
      { src: "/icon", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/apple-icon", sizes: "180x180", type: "image/png" },
    ],
  };
}
