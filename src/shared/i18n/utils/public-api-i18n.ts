import type { Locale } from "../types/i18n.types";
import { getPublicBookingApiCopy } from "./public-booking-api-i18n";
import { STORE_PUBLIC_AR } from "./public-api-i18n.ar";
import { STORE_PUBLIC_EN } from "./public-api-i18n.en";
import { STORE_PUBLIC_FR } from "./public-api-i18n.fr";

const STORE_PUBLIC_COPY = {
  ar: STORE_PUBLIC_AR,
  en: STORE_PUBLIC_EN,
  fr: STORE_PUBLIC_FR,
} as const;

export function getPublicApiCopy(locale: Locale) {
  return {
    ...getPublicBookingApiCopy(locale),
    ...STORE_PUBLIC_COPY[locale],
  };
}
