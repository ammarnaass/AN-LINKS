import type { Locale } from "@/shared/i18n/types/i18n.types";

export type LocalizedMessageMap = Record<Locale, string>;

/**
 * Typed domain error carrying an explicit HTTP status, stable machine code,
 * and trilingual message map so API routes avoid fragile text matching.
 */
export class ServiceError extends Error {
  public readonly code: string;
  public readonly httpStatus: number;
  public readonly localizedMessages?: LocalizedMessageMap;

  constructor(
    code: string,
    httpStatus: number,
    messageOrMap: string | LocalizedMessageMap
  ) {
    super(typeof messageOrMap === "string" ? messageOrMap : messageOrMap.ar);
    this.name = "ServiceError";
    this.code = code;
    this.httpStatus = httpStatus;
    if (typeof messageOrMap !== "string") {
      this.localizedMessages = messageOrMap;
    }
  }

  localize(locale: Locale = "ar"): string {
    if (!this.localizedMessages) return this.message;
    return this.localizedMessages[locale] || this.localizedMessages.ar || this.message;
  }
}

export function resolveServiceErrorResponse(
  error: unknown,
  locale: Locale,
  fallbackMessage: string,
  defaultStatus = 500
): { status: number; message: string; code?: string } {
  if (error instanceof ServiceError) {
    return {
      status: error.httpStatus,
      message: error.localize(locale),
      code: error.code,
    };
  }
  if (error instanceof Error && error.message) {
    return { status: defaultStatus, message: error.message };
  }
  return { status: defaultStatus, message: fallbackMessage };
}
