import { NextResponse } from "next/server";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { ServiceError } from "./service-error";

const INTERNAL_ERROR_PATTERN =
  /prisma|postgres|postgresql|database|sql\b|econnrefused|etimedout|enotfound|fetch failed|unexpected token|cannot read properties|invocation:|stack|syntaxerror/i;

/**
 * Prevents internal DB, SDK, and stack error strings from leaking in API responses.
 * Always returns `fallback` for 5xx responses or internal infrastructure failures.
 */
export function getSafeApiErrorMessage(
  error: unknown,
  fallback: string,
  status = 500,
  locale: Locale = "ar"
): string {
  if (status >= 500) {
    return fallback;
  }
  if (error instanceof ServiceError) {
    const localized = error.localize(locale).trim();
    return localized && !INTERNAL_ERROR_PATTERN.test(localized) ? localized : fallback;
  }
  if (!(error instanceof Error)) {
    return fallback;
  }
  const msg = error.message.trim();
  if (!msg || INTERNAL_ERROR_PATTERN.test(msg)) {
    return fallback;
  }
  return msg;
}

export function safeApiErrorResponse(
  error: unknown,
  fallback: string,
  status = 500,
  logContext?: string,
  locale: Locale = "ar"
) {
  const isInternalMsg = error instanceof Error && INTERNAL_ERROR_PATTERN.test(error.message);
  if (status >= 500 || isInternalMsg) {
    console.error(logContext || "[API_500]", error);
  }
  return NextResponse.json(
    { success: false, error: getSafeApiErrorMessage(error, fallback, status, locale) },
    { status }
  );
}

/** Resolves ServiceError HTTP statuses while sanitizing any internal DB/SDK error text. */
export function safeCaughtErrorResponse(
  error: unknown,
  fallback: string,
  defaultStatus = 400,
  logContext?: string,
  locale: Locale = "ar"
) {
  const status = error instanceof ServiceError ? error.httpStatus : defaultStatus;
  return safeApiErrorResponse(error, fallback, status, logContext, locale);
}
