import crypto from "node:crypto";
import { encryptSecret } from "@/shared/lib/crypto";
import { resolveMediaEntitlementSecret } from "@/shared/lib/media-entitlement-secret";

const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

function isEncryptedPayload(value: string): boolean {
  const parts = value.trim().split(":");
  return (
    parts.length === 3 &&
    /^[0-9a-fA-F]{24,32}$/.test(parts[0]) &&
    /^[0-9a-fA-F]{32}$/.test(parts[1]) &&
    /^[0-9a-fA-F]+$/.test(parts[2])
  );
}

/** Encrypts a calendar OAuth token unless already in AES-256-GCM payload format. */
export function encryptCalendarToken(token: string): string {
  const trimmed = token.trim();
  if (!trimmed) return "";
  if (isEncryptedPayload(trimmed)) return trimmed;
  return encryptSecret(trimmed);
}

export function resolveGoogleOAuthCredentials(): { clientId: string; clientSecret: string } {
  return {
    clientId: process.env.GOOGLE_CLIENT_ID || "",
    clientSecret: process.env.GOOGLE_CLIENT_SECRET || "",
  };
}

/** Build a signed Google OAuth consent URL for Calendar sync. */
export function buildGoogleCalendarAuthUrl(userId: string, redirectUri: string): string {
  const { clientId } = resolveGoogleOAuthCredentials();
  if (!clientId) return "";

  const ts = Date.now();
  const sig = crypto
    .createHmac("sha256", resolveMediaEntitlementSecret())
    .update(`${userId}:${ts}`)
    .digest("base64url");
  const state = Buffer.from(JSON.stringify({ userId, ts, sig })).toString("base64url");
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: "code",
    scope: CALENDAR_SCOPES,
    access_type: "offline",
    prompt: "consent",
    state,
  });

  return `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`;
}

/** Verify HMAC signature and expiry of a Google Calendar OAuth state parameter. */
export function verifyGoogleCalendarOAuthState(
  stateRaw: string,
  maxAgeMs = 15 * 60 * 1000
): { userId: string } | null {
  try {
    const parsed = JSON.parse(Buffer.from(stateRaw, "base64url").toString("utf-8")) as {
      userId?: string;
      ts?: number;
      sig?: string;
    };
    if (!parsed?.userId || typeof parsed.ts !== "number" || !parsed.sig) return null;
    if (Date.now() - parsed.ts > maxAgeMs || parsed.ts > Date.now() + 60_000) return null;

    const expectedSig = crypto
      .createHmac("sha256", resolveMediaEntitlementSecret())
      .update(`${parsed.userId}:${parsed.ts}`)
      .digest("base64url");
    const a = Buffer.from(parsed.sig);
    const b = Buffer.from(expectedSig);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    return { userId: parsed.userId };
  } catch {
    return null;
  }
}
