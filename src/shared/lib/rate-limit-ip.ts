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
 * Note: Next.js 15 removed `NextRequest.ip`, so header extraction uses trusted
 * Vercel / Cloudflare / `TRUST_PROXY_HEADERS=true` proxy boundaries explicitly.
 */
export function getClientIp(request: Request): string {
  if (process.env.VERCEL === "1" || Boolean(process.env.VERCEL_URL)) {
    return (
      extractForwardedClientIp(request.headers.get("x-vercel-forwarded-for")) ||
      sanitizeIpToken(request.headers.get("x-real-ip")) ||
      extractForwardedClientIp(request.headers.get("x-forwarded-for")) ||
      "127.0.0.1"
    );
  }

  if (process.env.TRUST_CLOUDFLARE_HEADERS === "true") {
    const cfIp = sanitizeIpToken(request.headers.get("cf-connecting-ip"));
    if (cfIp) return cfIp;
  }

  if (process.env.NODE_ENV === "test") {
    return (
      sanitizeIpToken(request.headers.get("cf-connecting-ip")) ||
      sanitizeIpToken(request.headers.get("x-real-ip")) ||
      extractForwardedClientIp(request.headers.get("x-forwarded-for")) ||
      "127.0.0.1"
    );
  }

  if (process.env.TRUST_PROXY_HEADERS === "true") {
    return (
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

  return "127.0.0.1";
}

export function normalizeRateLimitIdentity(identity: string): string {
  if (!identity.includes(":")) return identity;
  const groups = identity.toLowerCase().split(":").filter(Boolean);
  // Bucket full IPv6 addresses to /64 prefix to prevent trivial /128 address-rotation bypasses
  if (groups.length >= 4 && !identity.includes(".")) {
    return `${groups.slice(0, 4).join(":")}::/64`;
  }
  return identity;
}
