import { prisma } from "@/shared/db";
import { createGoogleCalendarMeeting } from "./google-calendar.service";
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
      serviceTitle: service?.title || "جلسة استشارة",
      clientName: input.clientName,
      clientEmail: input.clientEmail,
      startTime: input.startTime,
      durationMinutes: service?.durationMinutes || 30,
      timezone: input.clientTimezone,
      notes: input.clientNotes || undefined,
    });

    if (result.success && result.meetingUrl && !booking.meetingUrl) {
      await prisma.appointmentBooking.update({
        where: { id: booking.id },
        data: { meetingUrl: result.meetingUrl },
      });
    }
  } catch (error) {
    console.error("Non-blocking Google Calendar sync trigger error:", error);
  }
}
