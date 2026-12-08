import { NextRequest, NextResponse } from "next/server";
import crypto from "crypto";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { BOOKING_EMAIL_REGEX } from "@/features/appointments";
import {
  dispatchBookingSideEffects,
  getCreatorAppointmentQuota,
  reserveSlotAtomic,
} from "@/features/appointments/server";
import { createLivePspCheckoutSession } from "@/features/payments/services/psp-adapters.service";
import { assertNoGoogleCalendarConflict } from "@/features/appointments/server/calendar-busy.helper";
import { resolveMediaEntitlementSecret } from "@/features/bio/services/gated-media.service";
import { notifyNewBooking } from "@/features/notifications/server/web-push.service";
import { upsertAudienceCustomer } from "@/features/crm/server/audience-crm.service";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate-conversion.helper";
import { runInBackground } from "@/shared/lib/background-task";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const rateLimit = await enforceRateLimitAsync(req, "bio-book", {
    maxAttempts: 15,
    windowMs: 60000,
  });
  if (rateLimit) return rateLimit;

  try {
    const { username } = await params;
    const cleanUsername = username.toLowerCase().trim();

    const user = await prisma.user.findUnique({
      where: { username: cleanUsername },
      include: {
        profile: {
          select: { displayName: true, isPublished: true, timezone: true, whatsappAlertsEnabled: true },
        },
      },
    });

    if (!user || user.isSuspended || !user.profile?.isPublished) {
      return NextResponse.json({ success: false, error: "المستخدم غير متاح" }, { status: 404 });
    }

    const body = await req.json();
    const { serviceId, clientName, clientEmail, clientPhone, clientNotes, clientTimezone, gatewayCode, startTime } = body;

    if (!serviceId || !clientName || clientName.trim().length < 2 || !startTime) {
      return NextResponse.json({ success: false, error: "الاسم ووقت البدء والخدمة مطلوبة" }, { status: 400 });
    }
    if (!clientEmail || !BOOKING_EMAIL_REGEX.test(String(clientEmail).trim())) {
      return NextResponse.json({ success: false, error: "صيغة البريد الإلكتروني غير صالحة" }, { status: 400 });
    }

    const start = new Date(startTime);
    if (isNaN(start.getTime())) {
      return NextResponse.json({ success: false, error: "وقت بدء الموعد غير صالح" }, { status: 400 });
    }

    const service = await prisma.consultationService.findFirst({
      where: { id: serviceId, creatorId: user.id, isActive: true },
    });
    if (!service) {
      return NextResponse.json({ success: false, error: "باقة الخدمة غير متوفرة" }, { status: 404 });
    }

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
        return NextResponse.json({ success: false, error: "الاستشارات المدفوعة غير مفعلة على باقة هذا الحساب حالياً" }, { status: 403 });
      }
      const gwCode = typeof gatewayCode === "string" ? gatewayCode.trim() : "";
      const gateway = await prisma.paymentGateway.findFirst({
        where: { code: gwCode, isEnabled: true, supportedCurrencies: { has: service.currency } },
      });
      if (!gateway) {
        return NextResponse.json({ success: false, error: "يرجى اختيار بوابة دفع متاحة ومفعلة لهذه العملة" }, { status: 400 });
      }
      gatewayFeePercentage = gateway.feePercentage || 0;
      gatewayFeeFixed = gateway.feeFixed || 0;
      if (!gateway.isTestMode) {
        const baseUrl = (process.env.NEXTAUTH_URL || req.nextUrl.origin || "").replace(/\/$/, "");
        const psp = await createLivePspCheckoutSession({
          gatewayCode: gateway.code,
          referenceId: clientReferenceId!,
          amount: service.price,
          currency: service.currency,
          title: service.title,
          buyerEmail: String(clientEmail).trim().toLowerCase(),
          buyerName: String(clientName).trim(),
          successUrl: `${baseUrl}/${encodeURIComponent(cleanUsername)}?booking_paid=${encodeURIComponent(clientReferenceId!)}`,
          cancelUrl: `${baseUrl}/${encodeURIComponent(cleanUsername)}?booking_cancelled=1`,
          callbackUrl: `${baseUrl}/api/payments/webhook/${encodeURIComponent(gateway.code)}`,
          metadata: { serviceId: service.id, creatorId: user.id, referenceId: clientReferenceId! },
          publishableKey: gateway.publishableKey,
          secretKeyEncrypted: gateway.secretKeyEncrypted,
        });
        if (!psp.ok || !psp.checkoutUrl) {
          return NextResponse.json(
            { success: false, error: psp.error || "تتطلب بوابات الدفع الحية إتمام المصادقة عبر مزود الدفع الخارجي" },
            { status: 402 }
          );
        }
        liveCheckoutUrl = psp.checkoutUrl;
        paymentId = psp.providerTxId || clientReferenceId;
      } else if (process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true") {
        return NextResponse.json(
          { success: false, error: "بوابات الدفع الاختبارية غير مسموح بها لحجز المواعيد في بيئة الإنتاج" },
          { status: 402 }
        );
      } else {
        isSandbox = true;
      }
    }

    const rawRefCode = req.cookies.get("anlinks_ref")?.value?.trim() || null;
    const reqLocale = resolveApiLocale(req, typeof body?.locale === "string" ? body.locale : undefined);
    const eligibleRefCode = !isSandbox && service.price > 0 ? rawRefCode : null;
    const isPendingLive = Boolean(liveCheckoutUrl);
    const { booking, manageToken, creatorTimezone } = await reserveSlotAtomic({
      serviceId,
      creatorId: user.id,
      clientName: String(clientName),
      clientEmail: String(clientEmail),
      clientPhone: clientPhone ? String(clientPhone) : undefined,
      clientNotes: clientNotes ? String(clientNotes) : undefined,
      clientTimezone: clientTimezone ? String(clientTimezone) : undefined,
      gatewayCode: service.price > 0 ? String(gatewayCode) : "free",
      startTime: start,
      status: isPendingLive ? "PENDING_PAYMENT" : "CONFIRMED",
      lockedUntil: isPendingLive ? new Date(Date.now() + 15 * 60_000) : null,
      isSandbox,
      paymentId,
      clientReferenceId,
      affiliateCode: eligibleRefCode,
      preferredLocale: reqLocale,
      gatewayFeePercentage,
      gatewayFeeFixed,
    });

    if (!isPendingLive) {
      await runInBackground(() => notifyNewBooking(user.id, { clientName: booking.clientName, serviceTitle: service.title, bookingId: booking.id }));
      await runInBackground(() => upsertAudienceCustomer({ creatorId: user.id, email: booking.clientEmail, name: booking.clientName, phone: booking.clientPhone, tag: "حجز-موعد", orderAmount: isSandbox ? 0 : booking.amountPaid, isBooking: true }));
      if (eligibleRefCode && (booking.amountPaid ?? service.price) > 0) {
        await runInBackground(() => recordAffiliateConversionIfAttributed({ bookingId: booking.id, creatorId: user.id, grossAmount: booking.amountPaid ?? service.price, currency: service.currency || "SAR", refCode: eligibleRefCode, buyerEmail: booking.clientEmail }));
      }
      await dispatchBookingSideEffects({
        kind: "confirmed", bookingId: booking.id, manageToken, clientName: booking.clientName, clientEmail: booking.clientEmail, clientPhone: booking.clientPhone, whatsappEnabled: Boolean(user.profile?.whatsappAlertsEnabled),
        creatorEmail: user.email, creatorName: user.profile.displayName || user.username, serviceTitle: service.title, meetingType: service.meetingType, meetingUrl: booking.meetingUrl, meetingLocation: service.meetingLocation, startTime: booking.startTime, endTime: booking.endTime, creatorTimezone,
        locale: reqLocale,
      });
    }

    const tokenParam = encodeURIComponent(manageToken);
    const res = NextResponse.json({
      success: true,
      pending: isPendingLive,
      checkoutUrl: liveCheckoutUrl,
      claimRef: clientReferenceId,
      booking: {
        id: booking.id,
        clientName: booking.clientName,
        startTime: booking.startTime,
        endTime: booking.endTime,
        status: booking.status,
        isSandbox,
        amountPaid: booking.amountPaid,
        currency: service.currency,
        meetingType: service.meetingType,
        meetingLocation: service.meetingLocation,
        meetingUrl: booking.meetingUrl,
      },
      manageToken,
      manageUrl: `/bookings/${booking.id}?token=${tokenParam}`,
      meetingUrl: booking.meetingUrl,
      calendarUrls: {
        google: `/api/appointments/${booking.id}/calendar?format=google&token=${tokenParam}`,
        outlook: `/api/appointments/${booking.id}/calendar?format=outlook&token=${tokenParam}`,
        ics: `/api/appointments/${booking.id}/calendar?token=${tokenParam}`,
      },
    });
    if (isPendingLive && clientReferenceId) {
      const sig = crypto
        .createHmac("sha256", resolveMediaEntitlementSecret())
        .update(`claim:${clientReferenceId}`)
        .digest("hex");
      res.cookies.set("anlinks_claim_sig", sig, {
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
        path: "/",
        maxAge: 3600,
      });
    }
    return res;
  } catch (error) {
    const msg = error instanceof Error ? error.message : "فشل حجز الموعد";
    if (msg === "SLOT_BUSY_CALENDAR") {
      return NextResponse.json({ success: false, code: "SLOT_BUSY_CALENDAR", error: "هذا الموعد مشغول في تقويم مقدم الخدمة، يرجى اختيار موعد آخر" }, { status: 409 });
    }
    if (msg === "SLOT_ALREADY_RESERVED") {
      return NextResponse.json({ success: false, error: "هذا الموعد محجوز مسبقاً، يرجى اختيار موعد آخر" }, { status: 409 });
    }
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
