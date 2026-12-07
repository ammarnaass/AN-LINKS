import { Locale } from "../types/i18n.types";
import { getDirection, getFontClass, normalizeLocale } from "./direction";

function readCookieLocale(cookieHeader: string | null | undefined): string | null {
  if (!cookieHeader) return null;
  const nextMatch = cookieHeader.match(/(?:^|;\s*)NEXT_LOCALE=([a-zA-Z-]+)/);
  if (nextMatch?.[1]) return nextMatch[1];
  const legacyMatch = cookieHeader.match(/(?:^|;\s*)anlinks_locale=([a-zA-Z-]+)/);
  return legacyMatch?.[1] ?? null;
}

function readAcceptLanguageLocale(header: string | null | undefined): string | null {
  if (!header) return null;
  for (const segment of header.split(",")) {
    const code = segment.split(";")[0]?.trim().toLowerCase().slice(0, 2);
    if (code === "en" || code === "fr" || code === "ar") return code;
  }
  return null;
}

export function resolvePublicLocale(input?: {
  langParam?: string | null;
  cookieHeader?: string | null;
  acceptLanguage?: string | null;
}): Locale {
  if (input?.langParam) {
    const raw = input.langParam.trim().toLowerCase().slice(0, 2);
    if (raw === "en" || raw === "fr" || raw === "ar") return raw;
  }
  const cookieVal = readCookieLocale(input?.cookieHeader);
  if (cookieVal) return normalizeLocale(cookieVal);
  const acceptVal = readAcceptLanguageLocale(input?.acceptLanguage);
  if (acceptVal) return normalizeLocale(acceptVal);
  return "ar";
}

export function resolveApiLocale(
  request?: { headers?: { get?: (name: string) => string | null }; cookies?: { get?: (name: string) => { value?: string } | undefined } } | null,
  explicitLocale?: string | null
): Locale {
  const nextCookie = request?.cookies?.get?.("NEXT_LOCALE")?.value;
  const legacyCookie = request?.cookies?.get?.("anlinks_locale")?.value;
  const cookieHeader = nextCookie
    ? `NEXT_LOCALE=${nextCookie}`
    : legacyCookie
    ? `anlinks_locale=${legacyCookie}`
    : request?.headers?.get?.("cookie") ?? null;
  return resolvePublicLocale({
    langParam: explicitLocale ?? null,
    cookieHeader,
    acceptLanguage: request?.headers?.get?.("accept-language") ?? null,
  });
}

export function resolveClientBrowserLocale(): Locale {
  const cookieHeader = typeof document !== "undefined" ? document.cookie : undefined;
  const navLang = typeof navigator !== "undefined" ? navigator.language : undefined;
  return resolvePublicLocale({ cookieHeader, acceptLanguage: navLang });
}

export function getErrorBoundaryCopy(locale: Locale) {
  const dir = getDirection(locale);
  const fontClass = getFontClass(locale);
  const app = {
    ar: {
      title: "حدث خطأ غير متوقع",
      desc: "نعتذر عن هذا الخلل المؤقت. لقد تم تسجيل هذا الخطأ وسيعمل فريق الدعم الفني على معالجته فوراً.",
      retry: "إعادة المحاولة",
      home: "الرئيسية",
    },
    en: {
      title: "Something went wrong",
      desc: "We apologize for the temporary issue. This error has been logged and our team is looking into it.",
      retry: "Try Again",
      home: "Home",
    },
    fr: {
      title: "Une erreur inattendue est survenue",
      desc: "Veuillez nous excuser pour ce désagrément temporaire. L'erreur a été enregistrée.",
      retry: "Réessayer",
      home: "Accueil",
    },
  }[locale];

  const root = {
    ar: {
      title: "تعذر تحميل المنصة مؤقتاً",
      desc: "واجه النظام خطأ غير متوقع على المستوى الجذري. تم تسجيل الحادثة، ويمكنك إعادة المحاولة أو العودة للرئيسية.",
      retry: "إعادة التحميل",
      home: "الصفحة الرئيسية",
    },
    en: {
      title: "Unable to load the platform",
      desc: "A critical root error occurred. The incident has been logged. Please reload or return home.",
      retry: "Reload",
      home: "Home Page",
    },
    fr: {
      title: "Impossible de charger la plateforme",
      desc: "Une erreur critique s'est produite. L'incident a été enregistré. Veuillez recharger ou revenir à l'accueil.",
      retry: "Recharger",
      home: "Page d'accueil",
    },
  }[locale];

  return { lang: locale, dir, fontClass, app, root };
}

export function getPublicHtmlCopy(locale: Locale) {
  const dir = getDirection(locale);
  return {
    lang: locale,
    dir,
    invalidUnsubSig:
      locale === "en"
        ? "Invalid or expired unsubscribe link"
        : locale === "fr"
        ? "Lien de désinscription invalide ou expiré"
        : "رابط إلغاء الاشتراك غير صالح أو منتهي الصلاحية",
    nfc: (safeTitle: string) =>
      ({
        ar: {
          title: "البطاقة متوقفة مؤقتاً",
          heading: "بطاقة NFC متوقفة مؤقتاً",
          body: `قام مالك البطاقة (${safeTitle}) بإيقاف توجيه هذه البطاقة حالياً.`,
          cta: "العودة إلى AN LINKS",
        },
        en: {
          title: "NFC Card Paused",
          heading: "This NFC card is temporarily paused",
          body: `The owner of (${safeTitle}) has paused redirects for this card.`,
          cta: "Back to AN LINKS",
        },
        fr: {
          title: "Carte NFC en pause",
          heading: "Carte NFC temporairement désactivée",
          body: `Le propriétaire (${safeTitle}) a suspendu les redirections de cette carte.`,
          cta: "Retour à AN LINKS",
        },
      })[locale],
    newsletterUnsub: (scoped: boolean, safeEmail: string) =>
      ({
        ar: {
          heading: "تم إلغاء اشتراكك بنجاح",
          body: scoped
            ? `لن تتلقى رسائل بريدية مستقبلية من هذه القائمة على البريد ${safeEmail}.`
            : `لن تتلقى رسائل إعلانية من النشرة العامة لمنصة AN LINKS على البريد ${safeEmail}.`,
        },
        en: {
          heading: "You have been unsubscribed",
          body: scoped
            ? `You will no longer receive emails from this creator list at ${safeEmail}.`
            : `You will no longer receive AN LINKS marketing broadcasts at ${safeEmail}.`,
        },
        fr: {
          heading: "Désinscription confirmée",
          body: scoped
            ? `Vous ne recevrez plus d'e-mails de cette liste sur ${safeEmail}.`
            : `Vous ne recevrez plus les diffusions AN LINKS sur ${safeEmail}.`,
        },
      })[locale],
    bioUnsub: () =>
      ({
        ar: {
          heading: "تم إلغاء الاشتراك",
          body: "لن تصلك رسائل بريدية مستقبلية من هذه القائمة عبر AN LINKS.",
          jsonMessage: "تم إلغاء اشتراكك في النشرة البريدية بنجاح.",
        },
        en: {
          heading: "Unsubscribed",
          body: "You will no longer receive future emails from this list via AN LINKS.",
          jsonMessage: "You have unsubscribed from this newsletter.",
        },
        fr: {
          heading: "Désinscription confirmée",
          body: "Vous ne recevrez plus de futurs e-mails de cette liste via AN LINKS.",
          jsonMessage: "Vous êtes désinscrit de cette newsletter.",
        },
      })[locale],
  };
}
