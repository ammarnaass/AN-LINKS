import type { NextRequest } from "next/server";

export type EdgeLocale = "ar" | "en" | "fr";

function normalizeEdgeLocale(raw?: string | null): EdgeLocale | null {
  if (!raw) return null;
  const code = raw.trim().toLowerCase().slice(0, 2);
  if (code === "en" || code === "fr" || code === "ar") return code;
  return null;
}

/**
 * Resolves the user locale inside the Edge runtime from NEXT_LOCALE, anlinks_locale, or Accept-Language.
 */
export function resolveEdgeLocale(
  request?: Request | NextRequest | null
): EdgeLocale {
  if (!request) return "ar";
  const nextReq = request as NextRequest;
  const nextCookie = nextReq.cookies?.get?.("NEXT_LOCALE")?.value;
  if (nextCookie) return normalizeEdgeLocale(nextCookie) ?? "ar";
  const legacyCookie = nextReq.cookies?.get?.("anlinks_locale")?.value;
  if (legacyCookie) return normalizeEdgeLocale(legacyCookie) ?? "ar";

  const cookieHeader = request.headers?.get?.("cookie");
  if (cookieHeader) {
    const nextMatch = cookieHeader.match(/(?:^|;\s*)NEXT_LOCALE=([a-zA-Z-]+)/);
    const nextParsed = normalizeEdgeLocale(nextMatch?.[1]);
    if (nextParsed) return nextParsed;
    const legacyMatch = cookieHeader.match(/(?:^|;\s*)anlinks_locale=([a-zA-Z-]+)/);
    const legacyParsed = normalizeEdgeLocale(legacyMatch?.[1]);
    if (legacyParsed) return legacyParsed;
  }

  const acceptLanguage = request.headers?.get?.("accept-language");
  if (acceptLanguage) {
    for (const seg of acceptLanguage.split(",")) {
      const code = normalizeEdgeLocale(seg.split(";")[0]);
      if (code) return code;
    }
  }
  return "ar";
}

export function getEdgeAuthErrorCopy(locale: EdgeLocale) {
  return {
    ar: {
      dir: "rtl",
      unauthorized: "غير مصرح",
      sessionRevoked: "تم إنهاء الجلسة",
      requires2fa: "يتطلب إكمال التحقق الثنائي",
      maintenanceHtmlTitle: "وضع الصيانة | AN LINKS",
      maintenanceTitle: "المنصة تحت الصيانة المجدولة",
      maintenanceDefault: "المنصة تخضع لصيانة دورية مجدولة وسنعود للعمل خلال دقائق.",
    },
    en: {
      dir: "ltr",
      unauthorized: "Unauthorized",
      sessionRevoked: "Session revoked",
      requires2fa: "Two-factor verification required",
      maintenanceHtmlTitle: "Maintenance | AN LINKS",
      maintenanceTitle: "Scheduled Maintenance",
      maintenanceDefault: "AN LINKS is undergoing scheduled maintenance and will be back shortly.",
    },
    fr: {
      dir: "ltr",
      unauthorized: "Non autorisé",
      sessionRevoked: "Session expirée ou révoquée",
      requires2fa: "Vérification à deux facteurs requise",
      maintenanceHtmlTitle: "Maintenance | AN LINKS",
      maintenanceTitle: "Maintenance planifiée",
      maintenanceDefault: "AN LINKS est en cours de maintenance planifiée et sera bientôt de retour.",
    },
  }[locale];
}
