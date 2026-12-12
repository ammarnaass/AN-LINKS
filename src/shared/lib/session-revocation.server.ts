export interface EdgeUserAuthState {
  minIatMs?: number;
  isSuspended?: boolean;
  isDeleted?: boolean;
  role?: string;
}

function getRedisCreds(): { url: string; token: string } | null {
  const url = process.env.UPSTASH_REDIS_REST_URL?.trim();
  const token = process.env.UPSTASH_REDIS_REST_TOKEN?.trim();
  if (!url || !token) return null;
  return { url: url.replace(/\/$/, ""), token };
}

export async function markSessionRevokedInEdge(sessionToken: string): Promise<void> {
  if (!sessionToken) return;
  const redis = getRedisCreds();
  if (!redis) return;
  try {
    await fetch(`${redis.url}/set/session:revoked:${encodeURIComponent(sessionToken)}/1/EX/2592000`, {
      method: "POST",
      signal: AbortSignal.timeout(1000),
      headers: { Authorization: `Bearer ${redis.token}` },
    });
  } catch {
    // Non-blocking fallback: Node callbacks still check PostgreSQL UserSession
  }
}

export async function markUserAuthStateInEdge(
  userId: string,
  state: EdgeUserAuthState
): Promise<void> {
  if (!userId) return;
  const redis = getRedisCreds();
  if (!redis) return;
  const key = `user:auth:${userId}`;
  const pairs: string[] = [];
  if (typeof state.minIatMs === "number") pairs.push("minIatMs", String(state.minIatMs));
  if (typeof state.isSuspended === "boolean") pairs.push("isSuspended", state.isSuspended ? "1" : "0");
  if (typeof state.isDeleted === "boolean") pairs.push("isDeleted", state.isDeleted ? "1" : "0");
  if (typeof state.role === "string" && state.role) pairs.push("role", state.role);
  if (pairs.length === 0) return;

  try {
    await fetch(`${redis.url}/pipeline`, {
      method: "POST",
      signal: AbortSignal.timeout(1000),
      headers: {
        Authorization: `Bearer ${redis.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify([
        ["HSET", key, ...pairs],
        ["EXPIRE", key, "2592000"],
      ]),
    });
  } catch {
    // Non-blocking fallback
  }
}
