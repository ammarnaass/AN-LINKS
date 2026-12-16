import { DEFAULT_PLATFORM_SETTINGS } from "@/shared/constants/platform-defaults";

/** Canonical HTTPS public origin used when configured URLs are missing or local-only. */
export const DEFAULT_PUBLIC_APP_ORIGIN = `https://${DEFAULT_PLATFORM_SETTINGS.canonicalDomain}`;

/** Strips any trailing slash from a valid URL origin candidate. */
export function normalizeOrigin(candidate: string): string {
  return candidate.trim().replace(/\/$/, "");
}

/** Returns true when an origin is invalid, non-HTTPS, or points to localhost/private LAN. */
export function isLocalOrPrivateOrigin(origin: string): boolean {
  try {
    const parsed = new URL(origin);
    const host = parsed.hostname.toLowerCase();
    return (
      parsed.protocol !== "https:" ||
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host.startsWith("10.") ||
      host.startsWith("192.168.") ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
      host.endsWith(".local")
    );
  } catch {
    return true;
  }
}

/** Picks the first safe HTTPS public origin from candidates, or falls back to the canonical domain. */
export function resolvePublicAppOrigin(
  candidates: Array<string | null | undefined> = []
): string {
  for (const candidate of candidates) {
    if (!candidate) continue;
    const clean = normalizeOrigin(candidate);
    if (clean && !isLocalOrPrivateOrigin(clean)) {
      return clean;
    }
  }
  return DEFAULT_PUBLIC_APP_ORIGIN;
}

/** Rewrites a URL string to use the given target origin while preserving path and query string. */
export function replaceUrlOrigin(rawUrl: string, targetOrigin: string): string {
  const cleanOrigin = normalizeOrigin(targetOrigin);
  try {
    const parsed = new URL(rawUrl);
    return `${cleanOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    const path = rawUrl.startsWith("/") ? rawUrl : `/${rawUrl}`;
    return `${cleanOrigin}${path}`;
  }
}

/** Upgrades any local/non-HTTPS NFC or QR URL to a real public production URL. */
export function ensurePublicNfcUrl(
  rawUrl: string,
  extraCandidates: Array<string | null | undefined> = []
): string {
  try {
    const parsed = new URL(rawUrl);
    if (!isLocalOrPrivateOrigin(parsed.origin)) {
      return rawUrl;
    }
    const publicOrigin = resolvePublicAppOrigin([
      process.env.NEXT_PUBLIC_APP_URL,
      ...extraCandidates,
    ]);
    return `${publicOrigin}${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    const publicOrigin = resolvePublicAppOrigin([
      process.env.NEXT_PUBLIC_APP_URL,
      ...extraCandidates,
    ]);
    return replaceUrlOrigin(rawUrl, publicOrigin);
  }
}
