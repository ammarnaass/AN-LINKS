import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { resolveMediaEntitlementSecret } from "@/features/bio/services/gated-media.service";
import {
  GoogleCalendarBusyInterval,
  CalendarIntegrationDTO,
  CreateCalendarMeetingInput,
  CreatedCalendarEventResult,
} from "../types/calendar-sync.types";

const CALENDAR_SCOPES = [
  "https://www.googleapis.com/auth/calendar.events",
  "https://www.googleapis.com/auth/calendar.freebusy",
  "https://www.googleapis.com/auth/userinfo.email",
].join(" ");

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
  } catch {}

  const expiresAt = tokens.expires_in ? new Date(Date.now() + tokens.expires_in * 1000) : null;
  const integration = await prisma.creatorCalendarIntegration.upsert({
    where: { userId },
    create: {
      userId,
      provider: "GOOGLE",
      email: userEmail,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || null,
      expiresAt,
      syncEnabled: true,
      autoCreateEvent: true,
      lastSyncedAt: new Date(),
    },
    update: {
      email: userEmail,
      accessToken: tokens.access_token,
      refreshToken: tokens.refresh_token || undefined,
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
  const integration = await prisma.creatorCalendarIntegration.findUnique({ where: { userId } });
  if (!integration || !integration.syncEnabled || !integration.accessToken) return null;

  const isExpired = integration.expiresAt ? integration.expiresAt.getTime() - Date.now() < 60000 : false;
  if (!isExpired) return integration.accessToken;
  if (!integration.refreshToken) return null;

  const { clientId, clientSecret } = resolveGoogleOAuthCredentials();
  if (!clientId || !clientSecret) return null;

  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        client_id: clientId,
        client_secret: clientSecret,
        refresh_token: integration.refreshToken,
        grant_type: "refresh_token",
      }),
    });
    const refreshed = await res.json();
    if (!res.ok || !refreshed.access_token) return null;

    const expiresAt = refreshed.expires_in ? new Date(Date.now() + refreshed.expires_in * 1000) : null;
    await prisma.creatorCalendarIntegration.update({
      where: { userId },
      data: { accessToken: refreshed.access_token, expiresAt },
    });
    return refreshed.access_token;
  } catch {
    return null;
  }
}

export async function fetchGoogleCalendarBusySlots(
  userId: string,
  dateStr: string
): Promise<GoogleCalendarBusyInterval[]> {
  const token = await getValidAccessToken(userId);
  if (!token) return [];

  try {
    const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        timeMin: new Date(`${dateStr}T00:00:00.000Z`).toISOString(),
        timeMax: new Date(`${dateStr}T23:59:59.999Z`).toISOString(),
        items: [{ id: "primary" }],
      }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const busy = data?.calendars?.primary?.busy;
    return Array.isArray(busy)
      ? busy.map((b: any) => ({ start: new Date(b.start), end: new Date(b.end) }))
      : [];
  } catch {
    return [];
  }
}

export async function createGoogleCalendarMeeting(
  input: CreateCalendarMeetingInput
): Promise<CreatedCalendarEventResult> {
  const token = await getValidAccessToken(input.userId);
  if (!token) return { success: false, error: "حساب Google غير متصل أو منتهي الصلاحية" };

  const start = new Date(input.startTime);
  const end = new Date(start.getTime() + input.durationMinutes * 60000);
  const tz = input.timezone || "Asia/Riyadh";

  const eventPayload = {
    summary: `جلسة استشارة: ${input.serviceTitle} مع ${input.clientName}`,
    description: `جلسة استشارة محجوزة عبر AN LINKS.\nالعميل: ${input.clientName} (${input.clientEmail || "بدون بريد"})\nملاحظات: ${input.notes || "لا توجد"}`,
    start: { dateTime: start.toISOString(), timeZone: tz },
    end: { dateTime: end.toISOString(), timeZone: tz },
    conferenceData: {
      createRequest: {
        requestId: `anlinks-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        conferenceSolutionKey: { type: "hangoutsMeet" },
      },
    },
    attendees: input.clientEmail ? [{ email: input.clientEmail, displayName: input.clientName }] : [],
  };

  try {
    const res = await fetch(
      "https://www.googleapis.com/calendar/v3/calendars/primary/events?conferenceDataVersion=1",
      {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(eventPayload),
      }
    );
    const data = await res.json();
    if (!res.ok) return { success: false, error: data?.error?.message || "فشل إنشاء موعد التقويم" };

    const meetUrl =
      data.hangoutLink ||
      data.conferenceData?.entryPoints?.find((ep: any) => ep.entryPointType === "video")?.uri ||
      null;

    return { success: true, eventId: data.id, meetingUrl: meetUrl };
  } catch (err: any) {
    return { success: false, error: err?.message || "فشل الاتصال بـ Google Calendar" };
  }
}

export async function getCalendarIntegrationStatus(userId: string): Promise<CalendarIntegrationDTO> {
  const row = await prisma.creatorCalendarIntegration.findUnique({ where: { userId } });
  if (!row) {
    return {
      provider: "GOOGLE",
      email: null,
      syncEnabled: false,
      autoCreateEvent: false,
      lastSyncedAt: null,
      isConnected: false,
    };
  }
  return {
    id: row.id,
    provider: row.provider,
    email: row.email,
    syncEnabled: row.syncEnabled,
    autoCreateEvent: row.autoCreateEvent,
    lastSyncedAt: row.lastSyncedAt ? row.lastSyncedAt.toISOString() : null,
    isConnected: Boolean(row.accessToken),
  };
}

export async function disconnectCalendarIntegration(userId: string): Promise<boolean> {
  await prisma.creatorCalendarIntegration.deleteMany({ where: { userId } });
  return true;
}
