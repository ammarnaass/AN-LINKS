import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AN LINKS | منصة المبدعين والتجارة الذاتية",
    short_name: "AN LINKS",
    description: "نظام التشغيل والتجارة الذاتية المتكامل لصناع المحتوى والمستشارين لعام 2026",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0e17",
    theme_color: "#4edea3",
    dir: "rtl",
    lang: "ar",
    icons: [
      {
        src: "/logo-icon.svg",
        sizes: "192x192 512x512",
        type: "image/svg+xml",
        purpose: "maskable",
      },
      {
        src: "/favicon.svg",
        sizes: "48x48 72x72 96x96",
        type: "image/svg+xml",
      },
    ],
  };
}
