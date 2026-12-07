import { cookies, headers } from "next/headers";
import { LOCALE_COOKIE_NAME } from "../constants/locales";
import type { Locale } from "../types/i18n.types";
import { resolvePublicLocale } from "./public-html-locale";

/** Resolves request locale inside Next.js App Router server components and generateMetadata(). */
export async function resolveServerLocale(): Promise<Locale> {
  const cookieStore = await cookies();
  const headerStore = await headers();
  const nextVal = cookieStore.get(LOCALE_COOKIE_NAME)?.value;
  const legacyVal = cookieStore.get("anlinks_locale")?.value;
  const cookieHeader = nextVal
    ? `${LOCALE_COOKIE_NAME}=${nextVal}`
    : legacyVal
    ? `anlinks_locale=${legacyVal}`
    : headerStore.get("cookie");
  return resolvePublicLocale({
    cookieHeader,
    acceptLanguage: headerStore.get("accept-language"),
  });
}
