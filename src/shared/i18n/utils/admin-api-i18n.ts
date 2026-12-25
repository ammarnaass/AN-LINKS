import type { Locale } from "../types/i18n.types";
import { ADMIN_API_AR } from "./admin-api-i18n.ar";
import { ADMIN_API_EN } from "./admin-api-i18n.en";
import { ADMIN_API_FR } from "./admin-api-i18n.fr";

const ADMIN_API_COPY = {
  ar: ADMIN_API_AR,
  en: ADMIN_API_EN,
  fr: ADMIN_API_FR,
} as const;

export function getAdminApiCopy(locale: Locale) {
  return ADMIN_API_COPY[locale];
}
