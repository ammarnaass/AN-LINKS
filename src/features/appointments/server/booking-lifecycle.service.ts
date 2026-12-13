import crypto from "crypto";
import { prisma } from "@/shared/db";
import {
  acquireCreatorBookingLock,
  claimConfirmedBookingForRefundTx,
  finalizePaidBookingCancelWithRefund,
  verifyBookingOrHashManageToken,
} from "./booking-lock.helper";
import { enqueueBookingWebhookTx } from "./booking-notifications.service";
import { triggerCalendarDeleteAsync } from "./calendar-trigger.service";
import { runInBackground } from "@/shared/lib/background-task";
import { rescheduleBookingAtomic } from "./booking-reschedule.service";

export { rescheduleBookingAtomic };

export async function confirmBookingAtomic(bookingId: string, paymentId?: string) {
  return await prisma.$transaction(async (tx) => {
    const now = new Date();
    const booking = await tx.appointmentBooking.findUnique({ where: { id: bookingId } });
    if (!booking) throw new Error("BOOKING_NOT_FOUND");
    if (booking.status === "CONFIRMED") return { booking, transitioned: false };

    await acquireCreatorBookingLock(tx, booking.creatorId);

    const updated = await tx.appointmentBooking.updateMany({
      where: {
        id: bookingId,
        status: "PENDING_PAYMENT",
        OR: [{ lockedUntil: null }, { lockedUntil: { gt: now } }],
      },
      data: {
        status: "CONFIRMED",
        paymentId: paymentId || `pay_${crypto.randomUUID()}`,
        lockedUntil: null,
      },
    });

    if (updated.count === 0) throw new Error("LOCK_EXPIRED");

    const refreshed = await tx.appointmentBooking.findUnique({ where: { id: bookingId } });
    return { booking: refreshed!, transitioned: true };
  });
}

export async function cancelBookingAtomic(
  bookingId: string,
  rawToken: string,
  cancelReason?: string
) {
  const reasonText = cancelReason?.trim() || "تم الإلغاء بطلب العميل";
  const tx1 = await prisma.$transaction(async (tx) => {
    const now = new Date();
    const existing = await tx.appointmentBooking.findUnique({ where: { id: bookingId }, include: { service: true } });
    if (!existing) throw new Error("BOOKING_NOT_FOUND");
    if (!verifyBookingOrHashManageToken(rawToken, existing.manageTokenHash, existing)) {
      throw new Error("UNAUTHORIZED_TOKEN");
    }
    if (existing.status === "CANCELLED") throw new Error("ALREADY_CANCELLED");
    if (existing.status !== "CONFIRMED") throw new Error("INVALID_BOOKING_STATE");
    if (existing.startTime && new Date(existing.startTime).getTime() <= now.getTime()) {
      throw new Error("PAST_BOOKING_CANNOT_CANCEL");
    }

    await acquireCreatorBookingLock(tx, existing.creatorId);
    if (!existing.isSandbox && existing.amountPaid > 0) {
      await claimConfirmedBookingForRefundTx(tx, existing.id);
      return { needsRefund: true as const, booking: existing };
    }

    const updated = await tx.appointmentBooking.update({
      where: { id: existing.id },
      data: { status: "CANCELLED", cancelReason: reasonText },
      include: { service: true },
    });
    await enqueueBookingWebhookTx(tx, existing.creatorId, "booking.cancelled", {
      bookingId: updated.id,
      clientName: updated.clientName,
      cancelReason: updated.cancelReason,
    });
    return { needsRefund: false as const, booking: updated };
  });

  const cancelled = tx1.needsRefund
    ? await finalizePaidBookingCancelWithRefund(tx1.booking, reasonText)
    : tx1.booking;

  if (cancelled.googleCalendarEventId) {
    await runInBackground(() => triggerCalendarDeleteAsync?.(cancelled));
  }
  return cancelled;
}
