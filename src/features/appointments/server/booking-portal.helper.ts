import { prisma } from "@/shared/db";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import type { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import { normalizeTimezone } from "../utils/timezone";
import { cancelBookingAtomic, rescheduleBookingAtomic } from "./booking-lifecycle.service";
import { verifyBookingOrHashManageToken } from "./booking-manage-token.helper";
import { dispatchBookingSideEffects } from "./booking-notifications.service";

type PublicApiCopy = ReturnType<typeof getPublicApiCopy>;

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

/** Handles client reschedule or cancel requests and dispatches notifications. */
export async function executeBookingPortalMutation(params: {
  bookingId: string;
  rawToken: string;
  body: Record<string, unknown>;
  reqLocale: Locale;
  t: PublicApiCopy;
}) {
  const { bookingId, rawToken, body, reqLocale, t } = params;

  if (body.action === "reschedule") {
    const nextStart = new Date(String(body.newStartTime || ""));
    if (isNaN(nextStart.getTime())) {
      return { status: 400, payload: { success: false, error: t.rescheduleInvalid } };
    }
    const { booking, creatorTimezone } = await rescheduleBookingAtomic(bookingId, rawToken, nextStart);
    const creator = await prisma.user.findUnique({
      where: { id: booking.creatorId },
      select: {
        email: true,
        username: true,
        preferredLocale: true,
        profile: { select: { displayName: true, whatsappAlertsEnabled: true } },
      },
    });
    const mailLocale =
      (booking as { preferredLocale?: string | null }).preferredLocale || reqLocale || creator?.preferredLocale;

    await dispatchBookingSideEffects({
      kind: "rescheduled",
      bookingId: booking.id,
      manageToken: rawToken,
      clientName: booking.clientName,
      clientEmail: booking.clientEmail,
      clientPhone: booking.clientPhone,
      whatsappEnabled: Boolean(creator?.profile?.whatsappAlertsEnabled),
      creatorEmail: creator?.email,
      creatorName: creator?.profile?.displayName || creator?.username || t.consultantFallback,
      serviceTitle: booking.service.title,
      meetingType: booking.service.meetingType,
      meetingUrl: booking.meetingUrl,
      meetingLocation: booking.service.meetingLocation,
      startTime: booking.startTime,
      endTime: booking.endTime,
      creatorTimezone,
      locale: mailLocale,
    }).catch((err) => console.error("Client reschedule side effects error:", err));

    return { status: 200, payload: { success: true, booking } };
  }

  if (body.action === "cancel") {
    const reason = typeof body.cancelReason === "string" ? body.cancelReason : undefined;
    const updated = await cancelBookingAtomic(bookingId, rawToken, reason);
    const creator = await prisma.user.findUnique({
      where: { id: updated.creatorId },
      select: { email: true, username: true, preferredLocale: true, profile: { select: { displayName: true, timezone: true } } },
    });
    const mailLocale =
      (updated as { preferredLocale?: string | null }).preferredLocale || reqLocale || creator?.preferredLocale;

    await dispatchBookingSideEffects({
      kind: "cancelled",
      bookingId: updated.id,
      clientName: updated.clientName,
      clientEmail: updated.clientEmail,
      creatorEmail: creator?.email,
      creatorName: creator?.profile?.displayName || creator?.username || t.consultantFallback,
      serviceTitle: updated.service.title,
      startTime: updated.startTime,
      endTime: updated.endTime,
      creatorTimezone: normalizeTimezone(creator?.profile?.timezone),
      cancelReason: updated.cancelReason,
      locale: mailLocale,
    }).catch((err) => console.error("Client cancel side effects error:", err));

    return { status: 200, payload: { success: true, booking: updated } };
  }

  return { status: 400, payload: { success: false, error: t.unsupportedAction } };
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
