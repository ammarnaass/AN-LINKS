import { checkRateLimit, type RateLimitOptions, type RateLimitResult } from "./rate-limiter-local";

/** Distributed fixed-window rate limiter using Upstash Redis REST API when configured. */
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
