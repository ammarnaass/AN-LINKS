import { prisma } from "@/shared/db";
import { getUtcBoundsForCreatorDate, isValidCalendarDateStr } from "../utils/timezone";
import {
  GoogleCalendarBusyInterval,
  CalendarIntegrationDTO,
  CreateCalendarMeetingInput,
  CreatedCalendarEventResult,
  UpdateCalendarEventInput,
  CalendarEventMutationResult,
} from "../types/calendar-sync.types";
import {
  resolveGoogleOAuthCredentials,
  buildGoogleCalendarAuthUrl,
  verifyGoogleCalendarOAuthState,
  exchangeGoogleOAuthCode,
  getValidAccessToken,
} from "./google-calendar-oauth.helper";

export {
  resolveGoogleOAuthCredentials,
  buildGoogleCalendarAuthUrl,
  verifyGoogleCalendarOAuthState,
  exchangeGoogleOAuthCode,
  getValidAccessToken,
};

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
      data.conferenceData?.entryPoints?.find((ep: { entryPointType?: string; uri?: string }) => ep.entryPointType === "video")?.uri ||
      null;

    if (input.bookingId && data.id && typeof prisma.appointmentBooking?.update === "function") {
      await Promise.resolve(
        prisma.appointmentBooking.update({
          where: { id: input.bookingId },
          data: { googleCalendarEventId: data.id },
        })
      ).catch((err) => console.warn("Failed saving googleCalendarEventId:", input.bookingId, err));
    }

    return { success: true, eventId: data.id, meetingUrl: meetUrl };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل الاتصال بـ Google Calendar";
    return { success: false, error: message };
  }
}

export async function updateGoogleCalendarEvent(
  input: UpdateCalendarEventInput
): Promise<CalendarEventMutationResult> {
  if (!input.eventId) return { success: false, error: "MISSING_EVENT_ID" };
  const token = await getValidAccessToken(input.userId);
  if (!token) return { success: false, error: "حساب Google غير متصل أو منتهي الصلاحية" };

  const start = new Date(input.startTime);
  const end = new Date(start.getTime() + input.durationMinutes * 60000);
  const tz = input.timezone || "Asia/Riyadh";
  const bodyPayload: Record<string, unknown> = {
    start: { dateTime: start.toISOString(), timeZone: tz },
    end: { dateTime: end.toISOString(), timeZone: tz },
  };
  if (input.summary) bodyPayload.summary = input.summary;
  if (input.description) bodyPayload.description = input.description;

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(input.eventId)}`,
      {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify(bodyPayload),
      }
    );
    if (res.status === 404 || res.status === 410) {
      return { success: false, notFound: true, error: "EVENT_NOT_FOUND" };
    }
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      return { success: false, error: data?.error?.message || "فشل تحديث موعد التقويم" };
    }
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل الاتصال بـ Google Calendar";
    return { success: false, error: message };
  }
}

export async function deleteGoogleCalendarEvent(
  userId: string,
  eventId: string
): Promise<CalendarEventMutationResult> {
  if (!eventId) return { success: false, error: "MISSING_EVENT_ID" };
  const token = await getValidAccessToken(userId);
  if (!token) return { success: false, error: "حساب Google غير متصل أو منتهي الصلاحية" };

  try {
    const res = await fetch(
      `https://www.googleapis.com/calendar/v3/calendars/primary/events/${encodeURIComponent(eventId)}`,
      {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      }
    );
    if (res.status === 404 || res.status === 410) {
      return { success: true, notFound: true };
    }
    if (!res.ok) {
      const data = await res.json().catch(() => null);
      return { success: false, error: data?.error?.message || "فشل حذف موعد التقويم" };
    }
    return { success: true };
  } catch (err: unknown) {
    const message = err instanceof Error ? err.message : "فشل الاتصال بـ Google Calendar";
    return { success: false, error: message };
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
