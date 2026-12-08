import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { normalizeTimezone } from "@/features/appointments";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";
import {
  cancelBookingAtomic,
  dispatchBookingSideEffects,
  rescheduleBookingAtomic,
  verifyBookingOrHashManageToken,
} from "@/features/appointments/server";

function extractToken(req: NextRequest, bodyToken?: string): string {
  return (
    req.headers.get("x-manage-token") ||
    bodyToken ||
    new URL(req.url).searchParams.get("token") ||
    ""
  ).trim();
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const rateLimit = await enforceRateLimitAsync(req, "bio-manage-get", {
    maxAttempts: 40,
    windowMs: 60000,
  });
  if (rateLimit) return rateLimit;

  const t = getPublicApiCopy(resolveApiLocale(req));
  try {
    const { id } = await params;
    const rawToken = extractToken(req);

    const booking = await prisma.appointmentBooking.findUnique({
      where: { id },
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

    if (!booking) {
      return NextResponse.json({ success: false, error: t.bookingNotFound }, { status: 404 });
    }
    if (!verifyBookingOrHashManageToken(rawToken, booking.manageTokenHash, booking)) {
      return NextResponse.json({ success: false, error: t.invalidManageToken }, { status: 403 });
    }

    const tokenParam = encodeURIComponent(rawToken);
    return NextResponse.json(
      {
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
      {
        headers: {
          "Cache-Control": "no-store",
          "Referrer-Policy": "no-referrer",
        },
      }
    );
  } catch (error) {
    console.error("Client manage portal GET error:", error);
    return NextResponse.json({ success: false, error: t.bookingFetchErr }, { status: 500 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const rateLimit = await enforceRateLimitAsync(req, "bio-manage-patch", {
    maxAttempts: 20,
    windowMs: 60000,
  });
  if (rateLimit) return rateLimit;

  try {
    const { id } = await params;
    const body = await req.json();
    const rawToken = extractToken(req, body.token);
    const reqLocale = resolveApiLocale(req, typeof body?.locale === "string" ? body.locale : undefined);
    const t = getPublicApiCopy(reqLocale);

    if (body.action === "reschedule") {
      const nextStart = new Date(body.newStartTime);
      if (isNaN(nextStart.getTime())) {
        return NextResponse.json({ success: false, error: t.rescheduleInvalid }, { status: 400 });
      }
      const { booking, creatorTimezone } = await rescheduleBookingAtomic(id, rawToken, nextStart);
      const creator = await prisma.user.findUnique({
        where: { id: booking.creatorId },
        select: {
          email: true,
          username: true,
          preferredLocale: true,
          profile: { select: { displayName: true, whatsappAlertsEnabled: true } },
        },
      });
      const mailLocale = (booking as { preferredLocale?: string | null }).preferredLocale || reqLocale || creator?.preferredLocale;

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

      return NextResponse.json({ success: true, booking });
    }

    if (body.action === "cancel") {
      const updated = await cancelBookingAtomic(id, rawToken, body.cancelReason);
      const creator = await prisma.user.findUnique({
        where: { id: updated.creatorId },
        select: { email: true, username: true, preferredLocale: true, profile: { select: { displayName: true, timezone: true } } },
      });
      const mailLocale = (updated as { preferredLocale?: string | null }).preferredLocale || reqLocale || creator?.preferredLocale;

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

      return NextResponse.json({ success: true, booking: updated });
    }

    return NextResponse.json({ success: false, error: t.unsupportedAction }, { status: 400 });
  } catch (error) {
    const t = getPublicApiCopy(resolveApiLocale(req));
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
    return NextResponse.json({ success: false, error: errorText, code: msg }, { status });
  }
}
