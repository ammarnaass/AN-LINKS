import { NextResponse } from "next/server";
import { getClientIp, normalizeRateLimitIdentity } from "./rate-limit-ip";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

const RATE_LIMIT_MSG = {
  ar: "تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار قليلاً والمحاولة لاحقاً.",
  en: "Too many requests. Please wait a moment and try again.",
  fr: "Trop de requêtes. Veuillez patienter un instant avant de réessayer.",
} as const;

export { getClientIp };

interface RateLimitBucket {
  count: number;
  resetAt: number;
}

export interface RateLimitOptions {
  maxAttempts: number;
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

const MAX_STORE_ENTRIES = 5000;
const store = new Map<string, RateLimitBucket>();

function pruneExpiredBuckets(now: number) {
  if (store.size < MAX_STORE_ENTRIES) return;
  for (const [k, bucket] of store.entries()) {
    if (bucket.resetAt <= now) {
      store.delete(k);
    }
  }
  while (store.size >= MAX_STORE_ENTRIES) {
    const oldestKey = store.keys().next().value;
    if (oldestKey === undefined) break;
    store.delete(oldestKey);
  }
}

/**
 * Checks and increments an in-memory fixed-window rate limit counter for a composite key.
 */
export function checkRateLimit(
  key: string,
  { maxAttempts, windowMs }: RateLimitOptions,
  now: number = Date.now()
): RateLimitResult {
  pruneExpiredBuckets(now);

  const existing = store.get(key);
  if (!existing || existing.resetAt <= now) {
    store.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxAttempts - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  if (existing.count >= maxAttempts) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  existing.count += 1;
  return {
    allowed: true,
    remaining: Math.max(0, maxAttempts - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

/**
 * Enforces a route rate limit and returns a localized HTTP 429 response when exceeded, or null if allowed.
 */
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
    {
      success: false,
      error: RATE_LIMIT_MSG[locale],
      retryAfterSeconds: res.retryAfterSeconds,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(res.retryAfterSeconds),
      },
    }
  );
}

export async function checkRateLimitAsync(
  key: string,
  options: RateLimitOptions
): Promise<RateLimitResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!redisUrl || !redisToken) {
    return checkRateLimit(key, options);
  }

  const redisKey = `rl:${key}`;
  const windowSec = Math.max(1, Math.ceil(options.windowMs / 1000));
  try {
    const res = await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
      method: "POST",
      signal: AbortSignal.timeout(1500),
      headers: { Authorization: `Bearer ${redisToken}`, "Content-Type": "application/json" },
      body: JSON.stringify([
        ["INCR", redisKey],
        ["EXPIRE", redisKey, String(windowSec), "NX"],
        ["TTL", redisKey],
      ]),
    });
    if (res.ok) {
      const data = (await res.json()) as Array<{ result?: number }>;
      const count = Number(data?.[0]?.result ?? 1);
      const ttl = Number(data?.[2]?.result ?? windowSec);
      if (ttl === -1) {
        await fetch(`${redisUrl.replace(/\/$/, "")}/pipeline`, {
          method: "POST",
          signal: AbortSignal.timeout(1000),
          headers: { Authorization: `Bearer ${redisToken}`, "Content-Type": "application/json" },
          body: JSON.stringify([["EXPIRE", redisKey, String(windowSec)]]),
        }).catch(() => {});
      }
      const retryAfterSeconds = Number.isFinite(ttl) && ttl > 0 ? ttl : windowSec;
      return {
        allowed: count <= options.maxAttempts,
        remaining: Math.max(0, options.maxAttempts - count),
        retryAfterSeconds,
      };
    }
    if (process.env.NODE_ENV === "production") {
      console.warn("[SECURITY] Upstash Redis rate-limiter HTTP error; falling back to local limiter:", res.status);
    }
  } catch (err) {
    if (process.env.NODE_ENV === "production") {
      console.warn("[SECURITY] Upstash Redis rate-limiter unreachable; falling back to local limiter:", err);
    }
  }
  return checkRateLimit(key, options);
}

/**
 * Distributed fixed-window rate limiter using Upstash Redis REST API when configured,
 * falling back cleanly to process-local limiter in dev/test environments.
 */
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
    {
      success: false,
      error: RATE_LIMIT_MSG[locale],
      retryAfterSeconds: res.retryAfterSeconds,
    },
    { status: 429, headers: { "Retry-After": String(res.retryAfterSeconds) } }
  );
}

export function resetRateLimitStore() {
  store.clear();
}
