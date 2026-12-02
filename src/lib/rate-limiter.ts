import { NextResponse } from "next/server";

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

function isValidIpv4(ip: string): boolean {
  const parts = ip.split(".");
  if (parts.length !== 4) return false;
  return parts.every((seg) => {
    if (!/^\d{1,3}$/.test(seg)) return false;
    const n = Number(seg);
    return n >= 0 && n <= 255;
  });
}

function sanitizeIpToken(raw: string | null | undefined): string | null {
  const candidate = raw?.trim();
  if (!candidate || candidate.length > 45) return null;
  if (isValidIpv4(candidate)) return candidate;
  if (candidate.toLowerCase().startsWith("::ffff:") && isValidIpv4(candidate.slice(7))) {
    return candidate.slice(7);
  }
  if (
    candidate.includes(":") &&
    /^[0-9a-fA-F:]+$/.test(candidate) &&
    !candidate.includes(":::") &&
    candidate.split(":").length <= 8
  ) {
    return candidate;
  }
  return null;
}

function isPrivateOrLoopbackIp(ip: string): boolean {
  const normalized = ip.toLowerCase().startsWith("::ffff:") ? ip.slice(7) : ip;
  if (
    normalized === "::1" ||
    normalized === "0.0.0.0" ||
    normalized.startsWith("0.") ||
    normalized.startsWith("127.") ||
    normalized.startsWith("169.254.")
  ) {
    return true;
  }
  if (normalized.startsWith("10.") || normalized.startsWith("192.168.")) return true;
  if (normalized.startsWith("172.")) {
    const secondOctet = Number(normalized.split(".")[1]);
    if (Number.isFinite(secondOctet) && secondOctet >= 16 && secondOctet <= 31) return true;
  }
  if (normalized.startsWith("100.")) {
    const secondOctet = Number(normalized.split(".")[1]);
    if (Number.isFinite(secondOctet) && secondOctet >= 64 && secondOctet <= 127) return true;
  }
  const lower = normalized.toLowerCase();
  const firstHextet = lower.split(":")[0] || "";
  const ulaMatch = firstHextet.length === 4 && (firstHextet.startsWith("fc") || firstHextet.startsWith("fd"));
  return lower === "::" || ulaMatch || lower.startsWith("fe80:");
}

function extractForwardedClientIp(forwardedHeader: string | null | undefined): string | null {
  if (!forwardedHeader) return null;
  const tokens = forwardedHeader
    .split(",")
    .map((part) => sanitizeIpToken(part))
    .filter((token): token is string => Boolean(token));
  if (tokens.length === 0) return null;

  // Pick the rightmost non-private hop to prevent leftmost client-header spoofing
  for (let i = tokens.length - 1; i >= 0; i--) {
    if (!isPrivateOrLoopbackIp(tokens[i])) {
      return tokens[i];
    }
  }
  return tokens[tokens.length - 1];
}

/**
 * Extracts a normalized client IP address from incoming proxy/CDN headers.
 * Only trusts proxy headers when running behind a verified proxy (Vercel Edge,
 * explicit TRUST_PROXY_HEADERS=true, or unit tests).
 */
export function getClientIp(request: Request): string {
  const runtimeIp = sanitizeIpToken((request as { ip?: string }).ip);

  if (process.env.VERCEL === "1" || Boolean(process.env.VERCEL_URL)) {
    return (
      sanitizeIpToken(request.headers.get("x-vercel-forwarded-for")?.split(",")[0]) ||
      sanitizeIpToken(request.headers.get("x-real-ip")) ||
      runtimeIp ||
      "127.0.0.1"
    );
  }

  if (process.env.NODE_ENV === "test") {
    return (
      runtimeIp ||
      sanitizeIpToken(request.headers.get("cf-connecting-ip")) ||
      sanitizeIpToken(request.headers.get("x-real-ip")) ||
      extractForwardedClientIp(request.headers.get("x-forwarded-for")) ||
      "127.0.0.1"
    );
  }

  if (process.env.TRUST_PROXY_HEADERS === "true") {
    return (
      runtimeIp ||
      (process.env.TRUST_CLOUDFLARE_HEADERS === "true"
        ? sanitizeIpToken(request.headers.get("cf-connecting-ip"))
        : null) ||
      (process.env.TRUST_X_REAL_IP === "true"
        ? sanitizeIpToken(request.headers.get("x-real-ip"))
        : null) ||
      extractForwardedClientIp(request.headers.get("x-forwarded-for")) ||
      "127.0.0.1"
    );
  }

  return runtimeIp || "127.0.0.1";
}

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

function normalizeRateLimitIdentity(identity: string): string {
  if (!identity.includes(":")) return identity;
  const groups = identity.toLowerCase().split(":").filter(Boolean);
  // Bucket full IPv6 addresses to /64 prefix to prevent trivial /128 address-rotation bypasses
  if (groups.length >= 4 && !identity.includes(".")) {
    return `${groups.slice(0, 4).join(":")}::/64`;
  }
  return identity;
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

  return NextResponse.json(
    {
      success: false,
      error: "تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار قليلاً والمحاولة لاحقاً.",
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
      const retryAfterSeconds = Number.isFinite(ttl) && ttl > 0 ? ttl : windowSec;
      return {
        allowed: count <= options.maxAttempts,
        remaining: Math.max(0, options.maxAttempts - count),
        retryAfterSeconds,
      };
    }
  } catch {
    // Fallback cleanly if Redis REST is transiently unreachable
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

  return NextResponse.json(
    {
      success: false,
      error: "تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار قليلاً والمحاولة لاحقاً.",
      retryAfterSeconds: res.retryAfterSeconds,
    },
    { status: 429, headers: { "Retry-After": String(res.retryAfterSeconds) } }
  );
}

export function resetRateLimitStore() {
  store.clear();
}
