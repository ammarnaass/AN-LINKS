export interface EdgeOverlayResult {
  invalidated: boolean;
  overrideRole?: string;
}

/** Reads platform maintenance mode flags from Upstash Redis REST in Edge middleware. */
export async function getEdgeMaintenanceState(): Promise<{ active: boolean; message?: string }> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!redisUrl || !redisToken) return { active: false };

  try {
    const res = await fetch(`${redisUrl.replace(/\/$/, "")}/get/platform:maintenance`, {
      signal: AbortSignal.timeout(400),
      headers: { Authorization: `Bearer ${redisToken}` },
    });
    if (!res.ok) return { active: false };
    const json = (await res.json()) as { result?: string | null };
    if (!json?.result) return { active: false };
    const parsed = JSON.parse(json.result) as { maintenanceMode?: boolean; maintenanceMessage?: string };
    return { active: Boolean(parsed?.maintenanceMode), message: parsed?.maintenanceMessage };
  } catch {
    return { active: false };
  }
}

/** Checks Edge-cached session revocation, suspension/deletion, and role override state in Redis. */
export async function getEdgeSessionAuthOverlay(
  userId: string,
  sessionToken: string,
  tokenIatSec?: number,
  tokenLoginAtMs?: number
): Promise<EdgeOverlayResult> {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!redisUrl || !redisToken || !userId) return { invalidated: false };

  const base = redisUrl.replace(/\/$/, "");
  const headers = { Authorization: `Bearer ${redisToken}` };
  try {
    const checks: Promise<Response>[] = [
      fetch(`${base}/hgetall/${encodeURIComponent(`user:auth:${userId}`)}`, {
        signal: AbortSignal.timeout(350),
        headers,
      }),
    ];
    if (sessionToken) {
      checks.push(
        fetch(`${base}/get/session:revoked:${encodeURIComponent(sessionToken)}`, {
          signal: AbortSignal.timeout(350),
          headers,
        })
      );
    }
    const [userRes, sessRes] = await Promise.all(checks);
    if (sessRes?.ok) {
      const sJson = (await sessRes.json()) as { result?: string | null };
      if (sJson?.result === "1") return { invalidated: true };
    }
    if (userRes?.ok) {
      const uJson = (await userRes.json()) as { result?: string[] | null };
      if (Array.isArray(uJson?.result) && uJson.result.length > 0) {
        const hash: Record<string, string> = {};
        for (let i = 0; i < uJson.result.length - 1; i += 2) {
          hash[uJson.result[i]] = uJson.result[i + 1];
        }
        if (hash.isDeleted === "1" || hash.isSuspended === "1") {
          return { invalidated: true };
        }
        const minIatMs = hash.minIatMs ? Number(hash.minIatMs) : undefined;
        const issuedAtMs =
          typeof tokenLoginAtMs === "number"
            ? tokenLoginAtMs
            : typeof tokenIatSec === "number"
              ? tokenIatSec * 1000 + 999
              : undefined;
        if (
          typeof minIatMs === "number" &&
          Number.isFinite(minIatMs) &&
          typeof issuedAtMs === "number" &&
          issuedAtMs < minIatMs
        ) {
          return { invalidated: true };
        }
        return { invalidated: false, overrideRole: hash.role };
      }
    }
  } catch {
    // Non-blocking fallback to Node DB checks
  }
  return { invalidated: false };
}
