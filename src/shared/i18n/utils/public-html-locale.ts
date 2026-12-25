import { Locale } from "../types/i18n.types";
import { normalizeLocale } from "./direction";
export { getErrorBoundaryCopy, getPublicHtmlCopy } from "./public-html-copy";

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
