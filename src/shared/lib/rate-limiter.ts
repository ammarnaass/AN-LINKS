import { NextResponse } from "next/server";
import { getClientIp, normalizeRateLimitIdentity } from "./rate-limit-ip";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import {
  checkRateLimit,
  resetRateLimitStore,
  type RateLimitOptions,
  type RateLimitResult,
} from "./rate-limiter-local";
import { checkRateLimitAsync } from "./rate-limiter-redis";

const RATE_LIMIT_MSG = {
  ar: "تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار قليلاً والمحاولة لاحقاً.",
  en: "Too many requests. Please wait a moment and try again.",
  fr: "Trop de requêtes. Veuillez patienter un instant avant de réessayer.",
} as const;

export {
  getClientIp,
  checkRateLimit,
  checkRateLimitAsync,
  resetRateLimitStore,
  type RateLimitOptions,
  type RateLimitResult,
};

/** Enforces a route rate limit and returns a localized HTTP 429 response when exceeded, or null if allowed. */
export function enforceRateLimit(
  request: Request,
  namespace: string,
  options: RateLimitOptions,
  customIdentity?: string
): NextResponse | null {
  const identity = normalizeRateLimitIdentity(customIdentity || getClientIp(request));
  const res = checkRateLimit(`${namespace}:${identity}`, options);
  if (res.allowed) return null;

  const locale = resolveApiLocale(request);
  return NextResponse.json(
    { success: false, error: RATE_LIMIT_MSG[locale], retryAfterSeconds: res.retryAfterSeconds },
    { status: 429, headers: { "Retry-After": String(res.retryAfterSeconds) } }
  );
}

/** Distributed fixed-window rate limiter using Upstash Redis REST API when configured. */
export async function enforceRateLimitAsync(
  request: Request,
  namespace: string,
  options: RateLimitOptions,
  customIdentity?: string
): Promise<NextResponse | null> {
  const identity = normalizeRateLimitIdentity(customIdentity || getClientIp(request));
  const res = await checkRateLimitAsync(`${namespace}:${identity}`, options);
  if (res.allowed) return null;

  const locale = resolveApiLocale(request);
  return NextResponse.json(
    { success: false, error: RATE_LIMIT_MSG[locale], retryAfterSeconds: res.retryAfterSeconds },
    { status: 429, headers: { "Retry-After": String(res.retryAfterSeconds) } }
  );
}
