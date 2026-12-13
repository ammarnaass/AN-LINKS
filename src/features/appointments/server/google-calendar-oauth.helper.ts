import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { encryptSecret, resolveStoredSecret } from "@/shared/lib/crypto";
import { resolveMediaEntitlementSecret } from "@/shared/lib/media-entitlement-secret";
import { CalendarIntegrationDTO } from "../types/calendar-sync.types";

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

export async function exchangeGoogleOAuthCode(
  code: string,
  redirectUri: string,
  userId: string
): Promise<CalendarIntegrationDTO> {
  const { clientId, clientSecret } = resolveGoogleOAuthCredentials();
  if (!clientId || !clientSecret) {
    throw new Error("بيانات اعتماد Google OAuth غير مهيأة في متغيرات البيئة");
  }

  const tokenRes = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      code,
      client_id: clientId,
      client_secret: clientSecret,
      redirect_uri: redirectUri,
      grant_type: "authorization_code",
    }),
  });

  const tokens = await tokenRes.json();
  if (!tokenRes.ok || !tokens.access_token) {
    throw new Error(tokens.error_description || "فشل تبادل رمز Google OAuth");
  }

  let userEmail: string | null = null;
  try {
    const userinfoRes = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
      headers: { Authorization: `Bearer ${tokens.access_token}` },
    });
    if (userinfoRes.ok) userEmail = (await userinfoRes.json()).email || null;
  } catch (err) {
    if (process.env.NODE_ENV !== "test") {
      console.warn("[GoogleCalendarOAuth] Optional userinfo lookup failed:", err);
    }
  }

  const encryptedAccessToken = encryptCalendarToken(tokens.access_token);
  const encryptedRefreshToken = tokens.refresh_token
    ? encryptCalendarToken(tokens.refresh_token)
    : null;
  const expiresAt = tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null;

  const integration = await prisma.creatorCalendarIntegration.upsert({
    where: { userId },
    create: {
      userId,
      provider: "GOOGLE",
      email: userEmail,
      accessToken: encryptedAccessToken,
      refreshToken: encryptedRefreshToken,
      expiresAt,
      syncEnabled: true,
      autoCreateEvent: true,
      lastSyncedAt: new Date(),
    },
    update: {
      email: userEmail,
      accessToken: encryptedAccessToken,
      refreshToken: encryptedRefreshToken ?? undefined,
      expiresAt,
      syncEnabled: true,
      lastSyncedAt: new Date(),
    },
  });

  return {
    provider: integration.provider,
    email: integration.email,
    syncEnabled: integration.syncEnabled,
    autoCreateEvent: integration.autoCreateEvent,
    lastSyncedAt: integration.lastSyncedAt?.toISOString() || null,
    isConnected: true,
  };
}

export async function getValidAccessToken(userId: string): Promise<string | null> {
  if (typeof prisma.creatorCalendarIntegration?.findUnique !== "function") return null;
  const integration = await prisma.creatorCalendarIntegration.findUnique({ where: { userId } });
  if (!integration || !integration.syncEnabled || !integration.accessToken) return null;

  const plainAccessToken = resolveStoredSecret(integration.accessToken);
  const isExpired = integration.expiresAt ? integration.expiresAt.getTime() - Date.now() < 60000 : false;
  if (!isExpired) return plainAccessToken || null;

  const plainRefreshToken = resolveStoredSecret(integration.refreshToken);
  if (!plainRefreshToken) return null;

  const { clientId, clientSecret } = resolveGoogleOAuthCredentials();
  if (!clientId || !clientSecret) return null;

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: plainRefreshToken,
        grant_type: "refresh_token",
      }),
    });
    const refreshed = await res.json();
    if (!res.ok || !refreshed.access_token) return null;

    const expiresAt = refreshed.expires_in ? new Date(Date.now() + refreshed.expires_in * 1000) : null;
    await prisma.creatorCalendarIntegration.update({
      where: { userId },
      data: {
        accessToken: encryptCalendarToken(refreshed.access_token),
        ...(refreshed.refresh_token
          ? { refreshToken: encryptCalendarToken(refreshed.refresh_token) }
          : {}),
        expiresAt,
      },
    });
    return refreshed.access_token;
  } catch {
    return null;
  }
}
