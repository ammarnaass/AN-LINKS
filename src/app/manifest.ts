import { MetadataRoute } from "next";
import { resolveServerLocale } from "@/shared/i18n/utils/server-locale";
import { getDirection } from "@/shared/i18n/utils/direction";
import type { Locale } from "@/shared/i18n/types/i18n.types";

const MANIFEST_COPY: Record<Locale, { name: string; description: string }> = {
  ar: {
    name: "AN LINKS | صفحة الروابط والتجارة الرقمية لصنّاع المحتوى",
    description: "منصة متكاملة لصفحة الروابط، المتجر الرقمي، حجوزات المواعيد، والتحليلات المتقدمة.",
  },
  en: {
    name: "AN LINKS | Creator Bio & Digital Commerce",
    description: "All-in-one creator link-in-bio, digital store, bookings, and analytics platform.",
  },
  fr: {
    name: "AN LINKS | Lien en bio et commerce numérique pour créateurs",
    description: "Plateforme tout-en-un : page de liens, boutique numérique, réservations et analyses.",
  },
};

export default async function manifest(): Promise<MetadataRoute.Manifest> {
  const locale = await resolveServerLocale();
  const copy = MANIFEST_COPY[locale];

  return {
    name: copy.name,
    short_name: "AN LINKS",
    description: copy.description,
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#0a0e17",
    theme_color: "#4edea3",
    dir: getDirection(locale),
    lang: locale,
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
