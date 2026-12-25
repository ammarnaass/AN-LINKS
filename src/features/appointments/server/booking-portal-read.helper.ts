import { prisma } from "@/shared/db";
import type { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import { normalizeTimezone } from "../utils/timezone";
import { verifyBookingOrHashManageToken } from "./booking-manage-token.helper";

export type PublicApiCopy = ReturnType<typeof getPublicApiCopy>;

/** Loads client-facing booking details after verifying manageToken integrity. */
export async function getBookingPortalDetails(bookingId: string, rawToken: string, t: PublicApiCopy) {
  const booking = await prisma.appointmentBooking.findUnique({
    where: { id: bookingId },
    include: {
      service: true,
      creator: {
        select: {
          email: true,
          username: true,
          profile: { select: { displayName: true, avatarUrl: true, timezone: true } },
        },
      },
    },
  });

  if (!booking) return { ok: false as const, status: 404, error: t.bookingNotFound };
  if (!verifyBookingOrHashManageToken(rawToken, booking.manageTokenHash, booking)) {
    return { ok: false as const, status: 403, error: t.invalidManageToken };
  }

  const tokenParam = encodeURIComponent(rawToken);
  return {
    ok: true as const,
    payload: {
      success: true,
      booking: {
        id: booking.id,
        serviceId: booking.serviceId,
        clientName: booking.clientName,
        clientEmail: booking.clientEmail,
        clientPhone: booking.clientPhone,
        clientNotes: booking.clientNotes,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: booking.status,
        amountPaid: booking.amountPaid,
        currency: booking.service.currency,
        meetingUrl: booking.meetingUrl,
        rescheduleCount: booking.rescheduleCount,
        cancelReason: booking.cancelReason,
        service: {
          id: booking.service.id,
          title: booking.service.title,
          durationMinutes: booking.service.durationMinutes,
          price: booking.service.price,
          currency: booking.service.currency,
          meetingType: booking.service.meetingType,
          meetingLocation: booking.service.meetingLocation,
        },
        creator: {
          username: booking.creator.username,
          displayName: booking.creator.profile?.displayName || booking.creator.username,
          avatarUrl: booking.creator.profile?.avatarUrl,
          timezone: normalizeTimezone(booking.creator.profile?.timezone),
        },
      },
      calendarUrls: {
        google: `/api/appointments/${booking.id}/calendar?format=google&token=${tokenParam}`,
        outlook: `/api/appointments/${booking.id}/calendar?format=outlook&token=${tokenParam}`,
        ics: `/api/appointments/${booking.id}/calendar?token=${tokenParam}`,
      },
    },
  };
}

/** Maps booking lifecycle error codes to HTTP statuses and localized copy. */
export function mapBookingPortalError(error: unknown, t: PublicApiCopy) {
  const msg = error instanceof Error ? error.message : t.bookingUpdateErr;
  const status =
    msg === "UNAUTHORIZED_TOKEN"
      ? 403
      : msg === "BOOKING_NOT_FOUND"
        ? 404
        : msg === "ALREADY_CANCELLED" ||
            msg === "SLOT_ALREADY_RESERVED" ||
            msg === "SLOT_BUSY_CALENDAR" ||
            msg === "PAST_BOOKING_CANNOT_CANCEL" ||
            msg === "NOTICE_WINDOW_PASSED"
          ? 409
          : 400;
  const errorText =
    msg === "PAST_BOOKING_CANNOT_CANCEL"
      ? t.pastBookingCancelErr
      : msg === "SLOT_BUSY_CALENDAR"
        ? t.slotBusyCalendar
        : msg === "NOTICE_WINDOW_PASSED"
          ? t.noticeWindowErr
          : msg;
  return { status, errorText, code: msg };
}
