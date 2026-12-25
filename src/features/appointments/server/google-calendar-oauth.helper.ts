import { prisma } from "@/shared/db";
import { resolveStoredSecret } from "@/shared/lib/crypto";
import type { CalendarIntegrationDTO } from "../types/calendar-sync.types";
import {
  buildGoogleCalendarAuthUrl,
  encryptCalendarToken,
  resolveGoogleOAuthCredentials,
  verifyGoogleCalendarOAuthState,
} from "./google-calendar-oauth.crypto";

export {
  encryptCalendarToken,
  resolveGoogleOAuthCredentials,
  buildGoogleCalendarAuthUrl,
  verifyGoogleCalendarOAuthState,
};

/** Exchange a Google OAuth authorization code and persist encrypted Calendar tokens. */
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

/** Return a valid Google Calendar access token, refreshing automatically when expired. */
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
