import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AN LINKS | منصة المبدعين والتجارة الذاتية",
    short_name: "AN LINKS",
    description: "نظام التشغيل والتجارة الذاتية المتكامل لصناع المحتوى والمستشارين لعام 2026",
    start_url: "/dashboard",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#18181b",
    dir: "rtl",
    lang: "ar",
    icons: [
      {
        src: "/favicon.ico",
        sizes: "64x64 32x32 24x24 16x16",
        type: "image/x-icon",
      },
    ],
  };
}
