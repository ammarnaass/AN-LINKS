import type { Locale } from "../types/i18n.types";
import { SETTINGS_API_AR } from "./settings-api-i18n.ar";
import { SETTINGS_API_EN } from "./settings-api-i18n.en";
import { SETTINGS_API_FR } from "./settings-api-i18n.fr";

const SETTINGS_API_COPY = {
  ar: SETTINGS_API_AR,
  en: SETTINGS_API_EN,
  fr: SETTINGS_API_FR,
} as const;

export function getSettingsApiCopy(locale: Locale) {
  return SETTINGS_API_COPY[locale];
}
