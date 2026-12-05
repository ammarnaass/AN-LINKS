import { prisma } from "@/shared/db";
import {
  createGoogleCalendarMeeting,
  deleteGoogleCalendarEvent,
  updateGoogleCalendarEvent,
} from "./google-calendar.service";
import { ReserveSlotInput } from "../types/appointments.types";

interface ConfirmedBookingTarget {
  id: string;
  serviceId: string;
  startTime: Date;
  meetingUrl?: string | null;
}

export async function triggerCalendarSyncAsync(
  input: ReserveSlotInput,
  booking: ConfirmedBookingTarget
): Promise<void> {
  try {
    const integration = await prisma.creatorCalendarIntegration.findUnique({
      where: { userId: input.creatorId },
      select: { syncEnabled: true, autoCreateEvent: true },
    });

    if (!integration || !integration.syncEnabled || !integration.autoCreateEvent) {
      return;
    }

    const service = await prisma.consultationService.findUnique({
      where: { id: input.serviceId },
      select: { title: true, durationMinutes: true },
    });

    const result = await createGoogleCalendarMeeting({
      userId: input.creatorId,
      bookingId: booking.id,
      serviceTitle: service?.title || "جلسة استشارة",
      clientName: input.clientName,
      clientEmail: input.clientEmail,
      startTime: input.startTime,
      durationMinutes: service?.durationMinutes || 30,
      timezone: input.clientTimezone,
      notes: input.clientNotes || undefined,
    });

    if (result.success) {
      const patchData: { meetingUrl?: string; googleCalendarEventId?: string } = {};
      if (result.meetingUrl && !booking.meetingUrl) {
        patchData.meetingUrl = result.meetingUrl;
      }
      if (result.eventId && typeof prisma.appointmentBooking?.update === "function") {
        patchData.googleCalendarEventId = result.eventId;
      }
      if (Object.keys(patchData).length > 0 && typeof prisma.appointmentBooking?.update === "function") {
        await prisma.appointmentBooking.update({
          where: { id: booking.id },
          data: patchData,
        });
      }
    }
  } catch (error) {
    console.warn("Non-blocking Google Calendar sync trigger error:", error);
  }
}

export async function triggerCalendarUpdateAsync(
  booking: {
    id: string;
    creatorId: string;
    googleCalendarEventId?: string | null;
    startTime: Date;
    service?: { title?: string | null; durationMinutes?: number | null } | null;
  },
  timezone?: string
): Promise<void> {
  if (!booking.googleCalendarEventId) return;
  try {
    const res = await updateGoogleCalendarEvent({
      userId: booking.creatorId,
      eventId: booking.googleCalendarEventId,
      startTime: booking.startTime,
      durationMinutes: booking.service?.durationMinutes || 30,
      timezone,
    });
    if (!res.success) {
      console.warn("Google Calendar update warning:", booking.id, res.error);
      if (res.notFound && typeof prisma.appointmentBooking?.update === "function") {
        await Promise.resolve(
          prisma.appointmentBooking.update({ where: { id: booking.id }, data: { googleCalendarEventId: null } })
        ).catch(() => {});
      }
    }
  } catch (error) {
    console.warn("Non-blocking Google Calendar update error:", error);
  }
}

export async function triggerCalendarDeleteAsync(booking: {
  id: string;
  creatorId: string;
  googleCalendarEventId?: string | null;
}): Promise<void> {
  if (!booking.googleCalendarEventId) return;
  try {
    const res = await deleteGoogleCalendarEvent(booking.creatorId, booking.googleCalendarEventId);
    if (!res.success) {
      console.warn("Google Calendar delete warning:", booking.id, res.error);
    } else if (typeof prisma.appointmentBooking?.update === "function") {
      await Promise.resolve(
        prisma.appointmentBooking.update({ where: { id: booking.id }, data: { googleCalendarEventId: null } })
      ).catch(() => {});
    }
  } catch (error) {
    console.warn("Non-blocking Google Calendar delete error:", error);
  }
}
