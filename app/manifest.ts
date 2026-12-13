import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PillPal – יומן התרופות של המשפחה",
    short_name: "PillPal",
    description: "מתכננים את התרופות לשבוע, ו־PillPal מזכיר ומעדכן את כל המשפחה",
    start_url: "/",
    display: "standalone",
    background_color: "#f4eee2",
    theme_color: "#f4eee2",
    dir: "rtl",
    lang: "he",
    icons: [
      { src: "/icon.svg", sizes: "any", type: "image/svg+xml", purpose: "any" },
      { src: "/icon-maskable.svg", sizes: "any", type: "image/svg+xml", purpose: "maskable" },
    ],
  };
}
