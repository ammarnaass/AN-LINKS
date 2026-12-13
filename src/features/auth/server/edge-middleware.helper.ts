import { resolveAuthSecret } from "./auth-secret";
import {
  applyEdgeSecurityHeaders,
  createMaintenanceResponse,
} from "./edge-security-headers.helper";

export { applyEdgeSecurityHeaders, createMaintenanceResponse };

export interface EdgeOverlayResult {
  invalidated: boolean;
  overrideRole?: string;
}

export interface EdgeAuthState {
  hasValidIdentity: boolean;
  resolvedUserId: string;
  resolvedSessionToken: string;
  rememberExpired: boolean;
  edgeOverlay: EdgeOverlayResult;
  pending2fa: boolean;
  effectiveRevoked: boolean;
  effectiveRole: unknown;
}

const ROOT_DOMAINS = [
  "localhost",
  "127.0.0.1",
  "0.0.0.0",
  "anlinks.dev",
  "www.anlinks.dev",
  "app.anlinks.dev",
];

function getConfiguredRootHosts(): string[] {
  const configured = new Set<string>(ROOT_DOMAINS);
  const extra = process.env.APP_ROOT_DOMAINS || "";
  for (const raw of extra.split(",")) {
    const clean = raw.trim().toLowerCase().split(":")[0];
    if (clean) configured.add(clean);
  }
  for (const envUrl of [process.env.NEXTAUTH_URL, process.env.NEXT_PUBLIC_APP_URL]) {
    if (!envUrl) continue;
    try {
      const parsedHost = new URL(envUrl).hostname.toLowerCase();
      if (parsedHost) configured.add(parsedHost);
    } catch {
      // Ignore invalid env URL
    }
  }
  return Array.from(configured);
}

/**
 * Returns true when hostname points to a configured root app host or private/local network address.
 */
export function isInternalOrLocalHost(hostname: string): boolean {
  const cleanHost = hostname.toLowerCase().split(":")[0];
  if (getConfiguredRootHosts().includes(cleanHost)) return true;
  if (/^(127\.|192\.168\.|10\.|172\.(1[6-9]|2[0-9]|3[0-1])\.)/.test(hostname)) return true;
  if (hostname === "::1" || hostname === "[::1]") return true;
  if (hostname.endsWith(".local") || hostname.endsWith(".internal")) return true;
  return false;
}

/**
 * Verifies the HMAC-SHA256 OAuth 2FA completion cookie inside the Edge runtime.
 */
export async function verifyEdge2faProof(
  cookieVal: string | undefined,
  userId: string,
  sessionToken: string
): Promise<boolean> {
  if (!cookieVal || !userId || !sessionToken) return false;
  const secret = resolveAuthSecret();
  if (!secret || !globalThis.crypto?.subtle) return false;
  try {
    const key = await globalThis.crypto.subtle.importKey(
      "raw",
      new TextEncoder().encode(secret),
      { name: "HMAC", hash: "SHA-256" },
      false,
      ["sign"]
    );
    const sig = await globalThis.crypto.subtle.sign(
      "HMAC",
      key,
      new TextEncoder().encode(`oauth2fa:${userId}:${sessionToken}`)
    );
    const hex = Array.from(new Uint8Array(sig))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
    const expected = `${userId}:${hex}`;
    if (cookieVal.length !== expected.length) return false;
    let diff = 0;
    for (let i = 0; i < expected.length; i++) {
      diff |= cookieVal.charCodeAt(i) ^ expected.charCodeAt(i);
    }
    return diff === 0;
  } catch {
    return false;
  }
}

/**
 * Reads platform maintenance mode flags from Upstash Redis REST in Edge middleware.
 */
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

/**
 * Checks Edge-cached session revocation, suspension/deletion, and role override state in Redis.
 */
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
