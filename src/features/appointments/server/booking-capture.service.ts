import { prisma } from "@/shared/db";
import { dispatchBookingSideEffects, enqueueBookingWebhookTx } from "./booking-notifications.service";
import {
  acquireCreatorBookingLock,
  deriveBookingManageToken,
  handleLateBookingSlotConflictRefund,
} from "./booking-lock.helper";
import { hasBufferedBookingConflict } from "./appointments.scheduler";
import { triggerCalendarSyncAsync } from "./calendar-trigger.service";
import { notifyNewBooking } from "@/features/notifications/server/web-push.service";
import { upsertAudienceCustomer } from "@/features/crm/server/audience-crm.service";
import { recordAffiliateConversionIfAttributed } from "@/features/affiliate/server/creator-affiliate-conversion.helper";
import { runInBackground } from "@/shared/lib/background-task";
import {
  assertExpectedPayment,
  type CaptureExpectedAmounts,
} from "@/features/payments/services/nfc-capture.helper";
import { refundLateClosedBookingIfLive } from "./booking-late-refund.helper";

const BOOKING_INCLUDE = {
  service: true,
  creator: {
    include: {
      profile: { select: { displayName: true, timezone: true, whatsappAlertsEnabled: true } },
    },
  },
} as const;

/**
 * Transitions a PENDING_PAYMENT appointment booking to CONFIRMED idempotently
 * upon verified payment capture, then dispatches emails & webhooks.
 */
export async function confirmPendingBookingAtomic(
  paymentId: string,
  expected?: CaptureExpectedAmounts
) {
  let conflictTarget: {
    id: string;
    creatorId: string;
    isSandbox: boolean;
    amountPaid: number;
    gatewayCode?: string | null;
    paymentId?: string | null;
    clientReferenceId?: string | null;
    service?: { currency?: string | null } | null;
  } | null = null;

  let result;
  try {
    result = await prisma.$transaction(async (tx) => {
    const initial = await tx.appointmentBooking.findFirst({
      where: { OR: [{ paymentId }, { clientReferenceId: paymentId }] },
      include: BOOKING_INCLUDE,
    });
    if (!initial) return null;

    await acquireCreatorBookingLock(tx, initial.creatorId);

    const txBookingApi = tx.appointmentBooking as unknown as {
      findUnique?: typeof tx.appointmentBooking.findUnique;
      findMany?: typeof tx.appointmentBooking.findMany;
    };
    const existing =
      typeof txBookingApi.findUnique === "function"
        ? await txBookingApi.findUnique({
            where: { id: initial.id },
            include: BOOKING_INCLUDE,
          })
        : initial;

    if (!existing) return null;
    if (existing.status === "CONFIRMED" || existing.status === "COMPLETED") {
      return { alreadyConfirmed: true, booking: existing };
    }
    if (existing.status === "CANCELLED" || existing.status === "EXPIRED") {
      return { alreadyClosed: true as const, closedStatus: existing.status as string | null, lateRefunded: false, lateRefundFailed: false, booking: existing };
    }
    if (existing.status === "REFUND_PENDING" || existing.status === "REFUNDED") {
      return { alreadyClosed: true as const, closedStatus: null as string | null, lateRefunded: false, lateRefundFailed: false, booking: existing };
    }

    assertExpectedPayment(
      existing.amountPaid,
      existing.service?.currency || "SAR",
      expected
    );

    if (typeof txBookingApi.findMany === "function") {
      const now = new Date();
      const bufferMinutes = existing.bufferMinutes ?? existing.service?.bufferMinutes ?? 0;
      const windowStart = new Date(existing.startTime.getTime() - 4 * 3600_000);
      const windowEnd = new Date(existing.endTime.getTime() + Math.max(0, bufferMinutes) * 60_000 + 4 * 3600_000);
      const otherBookings = await txBookingApi.findMany({
        where: {
          creatorId: existing.creatorId,
          id: { not: existing.id },
          startTime: { lt: windowEnd },
          endTime: { gt: windowStart },
        },
        select: { id: true, startTime: true, endTime: true, status: true, lockedUntil: true, bufferMinutes: true },
      });
      if (hasBufferedBookingConflict(existing.startTime, existing.endTime, bufferMinutes, otherBookings, now, existing.id)) {
        conflictTarget = existing;
        throw new Error("SLOT_NO_LONGER_AVAILABLE");
      }
    }

    const updated = await tx.appointmentBooking.update({
      where: { id: existing.id },
      data: { status: "CONFIRMED", lockedUntil: null },
    });

    await enqueueBookingWebhookTx(tx, existing.creatorId, "booking.confirmed", {
      bookingId: updated.id,
      serviceId: updated.serviceId,
      clientName: updated.clientName,
      clientEmail: updated.clientEmail,
      startTime: updated.startTime,
      endTime: updated.endTime,
      amountPaid: updated.amountPaid,
      currency: existing.service?.currency || "SAR",
      meetingUrl: updated.meetingUrl,
    });

    if (
      typeof tx.creatorLedgerEntry?.upsert === "function" &&
      !updated.isSandbox &&
      updated.creatorNetAmount > 0
    ) {
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `booking:${updated.id}` },
        update: {},
        create: {
          userId: existing.creatorId,
          type: "CREDIT",
          sourceType: "APPOINTMENT",
          sourceId: updated.id,
          amount: updated.creatorNetAmount,
          currency: existing.service?.currency || "SAR",
          description: `حجز استشارة: ${existing.service?.title || updated.serviceId}`,
          idempotencyKey: `booking:${updated.id}`,
        },
      });
    }

    return { alreadyConfirmed: false, booking: updated, existing };
    });
  } catch (err) {
    if (err instanceof Error && err.message === "SLOT_NO_LONGER_AVAILABLE" && conflictTarget) {
      await handleLateBookingSlotConflictRefund(conflictTarget, expected?.resolvedPaymentId);
    }
    throw err;
  }

  if (result && result.alreadyClosed && result.closedStatus) {
    const lateOutcome = await refundLateClosedBookingIfLive(result.booking, expected);
    result.lateRefunded = lateOutcome.refunded;
    result.lateRefundFailed = Boolean(lateOutcome.failed);
  }

  if (result && !result.alreadyConfirmed && !result.alreadyClosed && result.existing) {
    const ex = result.existing;
    await runInBackground(() =>
      notifyNewBooking(ex.creatorId, {
        clientName: result.booking.clientName,
        serviceTitle: ex.service?.title || "استشارة",
        bookingId: result.booking.id,
      })
    );
    await runInBackground(() =>
      upsertAudienceCustomer({
        creatorId: ex.creatorId,
        email: result.booking.clientEmail,
        name: result.booking.clientName,
        phone: result.booking.clientPhone,
        tag: "حجز-موعد",
        orderAmount: result.booking.isSandbox ? 0 : result.booking.amountPaid,
        isBooking: true,
      })
    );
    await runInBackground(() =>
      triggerCalendarSyncAsync(
        {
          creatorId: ex.creatorId,
          serviceId: result.booking.serviceId,
          clientName: result.booking.clientName,
          clientEmail: result.booking.clientEmail,
          clientNotes: result.booking.clientNotes ?? undefined,
          clientTimezone: result.booking.clientTimezone || ex.creator?.profile?.timezone || "Asia/Riyadh",
          startTime: result.booking.startTime,
        },
        result.booking
      )
    );
    const refCode = (result.booking as { affiliateCode?: string | null }).affiliateCode || ex.affiliateCode;
    if (refCode && !result.booking.isSandbox && result.booking.amountPaid > 0) {
      await runInBackground(() =>
        recordAffiliateConversionIfAttributed({
          bookingId: result.booking.id,
          creatorId: ex.creatorId,
          grossAmount: result.booking.amountPaid,
          currency: ex.service?.currency || "SAR",
          refCode,
          buyerEmail: result.booking.clientEmail,
        })
      );
    }
    await dispatchBookingSideEffects({
      kind: "confirmed",
      bookingId: result.booking.id,
      manageToken: deriveBookingManageToken(result.booking.id, result.booking.clientEmail),
      clientName: result.booking.clientName,
      clientEmail: result.booking.clientEmail,
      clientPhone: result.booking.clientPhone,
      whatsappEnabled: Boolean(ex.creator?.profile?.whatsappAlertsEnabled),
      creatorEmail: ex.creator?.email,
      creatorName: ex.creator?.profile?.displayName || ex.creator?.username || "Creator",
      serviceTitle: ex.service?.title || "استشارة",
      meetingType: ex.service?.meetingType || "ONLINE",
      meetingUrl: result.booking.meetingUrl,
      meetingLocation: ex.service?.meetingLocation,
      startTime: result.booking.startTime,
      endTime: result.booking.endTime,
      creatorTimezone: ex.creator?.profile?.timezone || "Asia/Riyadh",
      locale:
        (result.booking as { preferredLocale?: string | null }).preferredLocale ??
        (ex as { preferredLocale?: string | null }).preferredLocale ??
        (ex.creator as { preferredLocale?: string | null } | undefined)?.preferredLocale,
    }).catch((err) => console.error("Booking confirmation email dispatch failed:", err));
  }

  return result;
}

/**
 * Releases expired PENDING_PAYMENT locks so abandoned holds do not linger.
 */
export async function expireStalePendingBookings() {
  const now = new Date();
  const res = await prisma.appointmentBooking.updateMany({
    where: { status: "PENDING_PAYMENT", lockedUntil: { lt: now } },
    data: { status: "EXPIRED" },
  });
  return res.count;
}
