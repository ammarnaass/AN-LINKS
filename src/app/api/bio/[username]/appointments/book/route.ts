import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { BOOKING_EMAIL_REGEX, buildBookingCreatedPayload } from "@/features/appointments";
import {
  assertNoGoogleCalendarConflict,
  dispatchBookingSideEffects,
  getCreatorAppointmentQuota,
  reserveSlotAtomic,
} from "@/features/appointments/server";
import { resolvePaidBookingGatewayCheckout } from "@/features/payments/server";
import { resolveMediaEntitlementSecret } from "@/features/bio/server";
import { notifyNewBooking } from "@/features/notifications/server";
import { upsertAudienceCustomer } from "@/features/crm/server";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server";
import { runInBackground } from "@/shared/lib/background-task";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getPublicApiCopy } from "@/shared/i18n/utils/public-api-i18n";

export async function POST(req: NextRequest, { params }: { params: Promise<{ username: string }> }) {
  const rateLimit = await enforceRateLimitAsync(req, "bio-book", { maxAttempts: 15, windowMs: 60000 });
  if (rateLimit) return rateLimit;

  try {
    const body = await req.json();
    const reqLocale = resolveApiLocale(req, typeof body?.locale === "string" ? body.locale : undefined);
    const t = getPublicApiCopy(reqLocale);
    const { username } = await params;
    const cleanUsername = username.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { username: cleanUsername },
      include: { profile: { select: { displayName: true, isPublished: true, timezone: true, whatsappAlertsEnabled: true } } },
    });
    if (!user || user.isSuspended || !user.profile?.isPublished) {
      return NextResponse.json({ success: false, error: t.accountUnavailable }, { status: 404 });
    }

    const { serviceId, clientName, clientEmail, clientPhone, clientNotes, clientTimezone, gatewayCode, startTime } = body;
    if (!serviceId || !clientName || clientName.trim().length < 2 || !startTime) {
      return NextResponse.json({ success: false, error: t.bookFieldsReq }, { status: 400 });
    }
    if (!clientEmail || !BOOKING_EMAIL_REGEX.test(String(clientEmail).trim())) {
      return NextResponse.json({ success: false, error: t.invalidEmail }, { status: 400 });
    }

    const start = new Date(startTime);
    if (isNaN(start.getTime())) {
      return NextResponse.json({ success: false, error: t.bookStartInvalid }, { status: 400 });
    }

    const service = await prisma.consultationService.findFirst({ where: { id: serviceId, creatorId: user.id, isActive: true } });
    if (!service) return NextResponse.json({ success: false, error: t.serviceUnavailable }, { status: 404 });

    const serviceDurationMinutes = Math.max(5, Number(service.durationMinutes) || 30);
    const serviceBufferMinutes = Math.max(0, Number(service.bufferMinutes) || 0);
    await assertNoGoogleCalendarConflict({
      creatorId: user.id,
      startTime: start,
      endTime: new Date(start.getTime() + serviceDurationMinutes * 60_000),
      bufferMinutes: serviceBufferMinutes,
      creatorTimezone: user.profile.timezone,
    });

    let isSandbox = false;
    let liveCheckoutUrl: string | undefined;
    let gatewayFeePercentage = 0;
    let gatewayFeeFixed = 0;
    const clientReferenceId = service.price > 0 ? `pay_${crypto.randomUUID()}` : null;
    let paymentId = clientReferenceId;

    if (service.price > 0) {
      const quota = await getCreatorAppointmentQuota(user.id);
      if (!quota.allowPaidServices) {
        return NextResponse.json({ success: false, error: t.paidConsultDisabled }, { status: 403 });
      }
      const gw = await resolvePaidBookingGatewayCheckout({
        gatewayCode, serviceId: service.id, serviceTitle: service.title, servicePrice: service.price,
        serviceCurrency: service.currency, creatorId: user.id, cleanUsername,
        clientEmail: String(clientEmail), clientName: String(clientName),
        clientReferenceId: clientReferenceId!, reqOrigin: req.nextUrl.origin || "", t,
      });
      if (!gw.ok) return NextResponse.json({ success: false, error: gw.error }, { status: gw.status });
      ({ isSandbox, liveCheckoutUrl, gatewayFeePercentage, gatewayFeeFixed, paymentId } = gw);
    }

    const rawRefCode = req.cookies.get("anlinks_ref")?.value?.trim() || null;
    const eligibleRefCode = !isSandbox && service.price > 0 ? rawRefCode : null;
    const isPendingLive = Boolean(liveCheckoutUrl);
    const { booking, manageToken, creatorTimezone } = await reserveSlotAtomic({
      serviceId, creatorId: user.id, clientName: String(clientName), clientEmail: String(clientEmail),
      clientPhone: clientPhone ? String(clientPhone) : undefined, clientNotes: clientNotes ? String(clientNotes) : undefined,
      clientTimezone: clientTimezone ? String(clientTimezone) : undefined,
      gatewayCode: service.price > 0 ? String(gatewayCode) : "free", startTime: start,
      status: isPendingLive ? "PENDING_PAYMENT" : "CONFIRMED",
      lockedUntil: isPendingLive ? new Date(Date.now() + 15 * 60_000) : null,
      isSandbox, paymentId, clientReferenceId, affiliateCode: eligibleRefCode, preferredLocale: reqLocale, gatewayFeePercentage, gatewayFeeFixed,
    });

    if (!isPendingLive) {
      await runInBackground(() => notifyNewBooking(user.id, { clientName: booking.clientName, serviceTitle: service.title, bookingId: booking.id }));
      await runInBackground(() => upsertAudienceCustomer({ creatorId: user.id, email: booking.clientEmail, name: booking.clientName, phone: booking.clientPhone, tag: "حجز-موعد", orderAmount: isSandbox ? 0 : booking.amountPaid, isBooking: true }));
      if (eligibleRefCode && (booking.amountPaid ?? service.price) > 0) {
        await runInBackground(() => recordAffiliateConversionIfAttributed({ bookingId: booking.id, creatorId: user.id, grossAmount: booking.amountPaid ?? service.price, currency: service.currency || "SAR", refCode: eligibleRefCode, buyerEmail: booking.clientEmail }));
      }
      await dispatchBookingSideEffects({
        kind: "confirmed", bookingId: booking.id, manageToken, clientName: booking.clientName, clientEmail: booking.clientEmail,
        clientPhone: booking.clientPhone, whatsappEnabled: Boolean(user.profile?.whatsappAlertsEnabled),
        creatorEmail: user.email, creatorName: user.profile.displayName || user.username, serviceTitle: service.title,
        meetingType: service.meetingType, meetingUrl: booking.meetingUrl, meetingLocation: service.meetingLocation,
        startTime: booking.startTime, endTime: booking.endTime, creatorTimezone, locale: reqLocale,
      });
    }

    const res = NextResponse.json(
      buildBookingCreatedPayload({ booking, service, isPendingLive, liveCheckoutUrl, clientReferenceId, isSandbox, manageToken })
    );
    if (isPendingLive && clientReferenceId) {
      const sig = crypto.createHmac("sha256", resolveMediaEntitlementSecret()).update(`claim:${clientReferenceId}`).digest("hex");
      res.cookies.set("anlinks_claim_sig", sig, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 3600 });
    }
    return res;
  } catch (error) {
    const t = getPublicApiCopy(resolveApiLocale(req));
    const msg = error instanceof Error ? error.message : t.bookFailed;
    if (msg === "SLOT_BUSY_CALENDAR") return NextResponse.json({ success: false, code: "SLOT_BUSY_CALENDAR", error: t.slotBusyCalendar }, { status: 409 });
    if (msg === "SLOT_ALREADY_RESERVED") return NextResponse.json({ success: false, error: t.slotReserved }, { status: 409 });
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
