import { NextResponse } from "next/server";

const INTERNAL_ERROR_PATTERN =
  /prisma|postgres|postgresql|database|sql\b|econnrefused|etimedout|enotfound|fetch failed|unexpected token|cannot read properties|invocation:|stack|syntaxerror/i;

/**
 * Prevents internal DB, SDK, and stack error strings from leaking in API responses.
 * Always returns `fallback` for 5xx responses or internal infrastructure failures.
 */
export function getSafeApiErrorMessage(
  error: unknown,
  fallback: string,
  status = 500
): string {
  if (status >= 500) {
    return fallback;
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
  logContext?: string
) {
  if (status >= 500) {
    console.error(logContext || "[API_500]", error);
  }
  return NextResponse.json(
    { success: false, error: getSafeApiErrorMessage(error, fallback, status) },
    { status }
  );
}
