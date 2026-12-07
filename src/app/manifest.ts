import { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "AN LINKS | Creator Bio & Digital Commerce",
    short_name: "AN LINKS",
    description: "All-in-one creator link-in-bio, digital store, bookings, and analytics platform.",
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
        src: "/anlinks-brand-showcase.png",
        sizes: "512x512",
        type: "image/png",
      },
      {
        src: "/favicon.svg",
        sizes: "48x48 72x72 96x96",
        type: "image/svg+xml",
      },
    ],
  };
}
