import { prisma } from "@/shared/db";
import { dispatchBookingSideEffects, enqueueBookingWebhookTx } from "./booking-notifications.service";
import { notifyNewBooking } from "@/features/notifications/server/web-push.service";
import { upsertAudienceCustomer } from "@/features/crm/server/audience-crm.service";
import { runInBackground } from "@/shared/lib/background-task";
import {
  assertExpectedPayment,
  type CaptureExpectedAmounts,
} from "@/features/payments/services/nfc-capture.helper";

/**
 * Transitions a PENDING_PAYMENT appointment booking to CONFIRMED idempotently
 * upon verified payment capture, then dispatches emails & webhooks.
 */
export async function confirmPendingBookingAtomic(
  paymentId: string,
  expected?: CaptureExpectedAmounts
) {
  const result = await prisma.$transaction(async (tx) => {
    const existing = await tx.appointmentBooking.findFirst({
      where: { OR: [{ paymentId }, { clientReferenceId: paymentId }] },
      include: {
        service: true,
        creator: {
          include: {
            profile: { select: { displayName: true, timezone: true, whatsappAlertsEnabled: true } },
          },
        },
      },
    });
    if (!existing) return null;
    if (existing.status === "CONFIRMED" || existing.status === "COMPLETED") {
      return { alreadyConfirmed: true, booking: existing };
    }
    if (existing.status === "CANCELLED" || existing.status === "EXPIRED") {
      return { alreadyClosed: true, booking: existing };
    }

    assertExpectedPayment(
      existing.amountPaid,
      existing.service?.currency || "SAR",
      expected
    );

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
    await dispatchBookingSideEffects({
      kind: "confirmed",
      bookingId: result.booking.id,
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
    where: {
      status: "PENDING_PAYMENT",
      lockedUntil: { lt: now },
    },
    data: { status: "EXPIRED" },
  });
  return res.count;
}
