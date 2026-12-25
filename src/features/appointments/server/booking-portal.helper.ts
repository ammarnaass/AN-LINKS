import { prisma } from "@/shared/db";
import type { Locale } from "@/shared/i18n/types/i18n.types";
import { normalizeTimezone } from "../utils/timezone";
import { cancelBookingAtomic, rescheduleBookingAtomic } from "./booking-lifecycle.service";
import { dispatchBookingSideEffects } from "./booking-notifications.service";
import {
  getBookingPortalDetails,
  mapBookingPortalError,
  type PublicApiCopy,
} from "./booking-portal-read.helper";

export { getBookingPortalDetails, mapBookingPortalError };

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
