import type { Locale } from "../types/i18n.types";
import { normalizeLocale } from "./direction";

export function parseHexRgb(hex?: string | null): [number, number, number] | null {
  if (!hex) return null;
  const clean = hex.trim().replace(/^#/, "");
  if (/^[0-9a-f]{3}$/i.test(clean)) {
    return [
      parseInt(clean[0] + clean[0], 16),
      parseInt(clean[1] + clean[1], 16),
      parseInt(clean[2] + clean[2], 16),
    ];
  }
  if (/^[0-9a-f]{6}$/i.test(clean)) {
    return [
      parseInt(clean.slice(0, 2), 16),
      parseInt(clean.slice(2, 4), 16),
      parseInt(clean.slice(4, 6), 16),
    ];
  }
  return null;
}

export function relativeLuminance(rgb: [number, number, number]): number {
  const [r, g, b] = rgb.map((v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Returns accessible button text class based on custom hex accent background luminance. */
export function getAccentContrastTextClass(hex?: string | null): "text-slate-950" | "text-white" {
  const rgb = parseHexRgb(hex);
  if (!rgb) return "text-slate-950";
  return relativeLuminance(rgb) > 0.179 ? "text-slate-950" : "text-white";
}

const BADGE_TRANSLATIONS: Record<string, { en: string; fr: string }> = {
  "الأكثر شعبية": { en: "Most Popular", fr: "Le plus populaire" },
  "الأكثر اختياراً": { en: "Most Chosen", fr: "La plus choisie" },
  "عرض خاص": { en: "Special Offer", fr: "Offre spéciale" },
  "موصى به": { en: "Recommended", fr: "Recommandé" },
  "جديد": { en: "New", fr: "Nouveau" },
  "للشركات": { en: "For Teams", fr: "Pour équipes" },
  "للشركات والعلامات": { en: "For Teams & Brands", fr: "Pour équipes & marques" },
  "للعلامات التجارية": { en: "For Brands", fr: "Pour les marques" },
};

/** Translates Arabic DB plan badge strings for EN/FR views. */
export function localizePlanBadge(badge?: string | null, locale: Locale = "ar"): string {
  const trimmed = badge?.trim();
  if (!trimmed) return "";
  if (locale === "ar") return trimmed;
  const known = BADGE_TRANSLATIONS[trimmed];
  if (known) return known[locale];
  if (/[\u0600-\u06FF]/.test(trimmed)) {
    return locale === "fr" ? "Recommandé" : "Featured";
  }
  return trimmed;
}

/** Resolves locale from cookie first, falling back to Accept-Language header. */
export function resolveRequestLocale(cookieVal?: string | null, acceptLanguage?: string | null): Locale {
  if (cookieVal) return normalizeLocale(cookieVal);
  if (acceptLanguage) {
    const first = acceptLanguage.split(",")[0]?.trim();
    if (first) return normalizeLocale(first);
  }
  return "ar";
}
