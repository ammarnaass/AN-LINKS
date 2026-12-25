import { prisma } from "@/shared/db";
import { getUtcBoundsForCreatorDate, isValidCalendarDateStr } from "../utils/timezone";
import type {
  CalendarIntegrationDTO,
  GoogleCalendarBusyInterval,
} from "../types/calendar-sync.types";
import {
  resolveGoogleOAuthCredentials,
  buildGoogleCalendarAuthUrl,
  verifyGoogleCalendarOAuthState,
  exchangeGoogleOAuthCode,
  getValidAccessToken,
} from "./google-calendar-oauth.helper";
import {
  createGoogleCalendarMeeting,
  updateGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
} from "./google-calendar-events.helper";

export {
  resolveGoogleOAuthCredentials,
  buildGoogleCalendarAuthUrl,
  verifyGoogleCalendarOAuthState,
  exchangeGoogleOAuthCode,
  getValidAccessToken,
  createGoogleCalendarMeeting,
  updateGoogleCalendarEvent,
  deleteGoogleCalendarEvent,
};

/** Fetch busy intervals from Google Calendar freeBusy API for a specific creator date. */
export async function fetchGoogleCalendarBusySlots(
  userId: string,
  dateStr: string,
  creatorTimezone = "Asia/Riyadh"
): Promise<GoogleCalendarBusyInterval[]> {
  if (!isValidCalendarDateStr(dateStr)) return [];
  const token = await getValidAccessToken(userId);
  if (!token) return [];

  try {
    const { dayStartUtc, dayEndUtc } = getUtcBoundsForCreatorDate(dateStr, creatorTimezone);
    const res = await fetch("https://www.googleapis.com/calendar/v3/freeBusy", {
      method: "POST",
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        timeMin: dayStartUtc.toISOString(),
        timeMax: dayEndUtc.toISOString(),
        items: [{ id: "primary" }],
      }),
    });
    if (!res.ok) return [];
    const data = await res.json();
    const busy = data?.calendars?.primary?.busy;
    return Array.isArray(busy)
      ? busy.map((b: { start: string; end: string }) => ({ start: new Date(b.start), end: new Date(b.end) }))
      : [];
  } catch {
    return [];
  }
}

/** Read current Google Calendar integration status for a creator account. */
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

/** Remove stored Google Calendar OAuth tokens for a creator. */
export async function disconnectCalendarIntegration(userId: string): Promise<boolean> {
  await prisma.creatorCalendarIntegration.deleteMany({ where: { userId } });
  return true;
}
