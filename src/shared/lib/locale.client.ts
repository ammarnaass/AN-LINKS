import { postJson } from "@/shared/lib/api-client";
import type { Locale } from "../i18n/types/i18n.types";

export function persistLocalePreference(locale: Locale) {
  return postJson<{ success?: boolean }>("/api/i18n/locale", { locale });
}
