import { prisma } from "@/shared/db";
import { acquireCreatorBookingLock, handleLateBookingSlotConflictRefund } from "./booking-lock.helper";
import { hasBufferedBookingConflict } from "./appointments.scheduler";
import { assertExpectedPayment, type CaptureExpectedAmounts } from "@/features/payments/server";
import { refundLateClosedBookingIfLive } from "./booking-late-refund.helper";
import { dispatchConfirmedBookingPostCapture, recordConfirmedBookingTxEffects } from "./booking-capture-effects.helper";

const BOOKING_INCLUDE = {
  service: true,
  creator: {
    include: {
      profile: { select: { displayName: true, timezone: true, whatsappAlertsEnabled: true } },
    },
  },
} as const;

type ConflictBookingSnapshot = {
  id: string;
  creatorId: string;
  isSandbox: boolean;
  amountPaid: number;
  gatewayCode?: string | null;
  paymentId?: string | null;
  clientReferenceId?: string | null;
  service?: { currency?: string | null } | null;
};

/**
 * Transitions a PENDING_PAYMENT appointment booking to CONFIRMED idempotently
 * upon verified payment capture, then dispatches emails & webhooks.
 */
export async function confirmPendingBookingAtomic(paymentId: string, expected?: CaptureExpectedAmounts) {
  let conflictTarget: ConflictBookingSnapshot | null = null;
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
          ? await txBookingApi.findUnique({ where: { id: initial.id }, include: BOOKING_INCLUDE })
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

      assertExpectedPayment(existing.amountPaid, (existing as { currency?: string }).currency || existing.service?.currency || "SAR", expected);

      if (typeof txBookingApi.findMany === "function") {
        const now = new Date();
        const bufferMinutes = existing.bufferMinutes ?? existing.service?.bufferMinutes ?? 0;
        const windowStart = new Date(existing.startTime.getTime() - 4 * 3600_000);
        const windowEnd = new Date(existing.endTime.getTime() + Math.max(0, bufferMinutes) * 60_000 + 4 * 3600_000);
        const otherBookings = await txBookingApi.findMany({
          where: { creatorId: existing.creatorId, id: { not: existing.id }, startTime: { lt: windowEnd }, endTime: { gt: windowStart } },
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

      await recordConfirmedBookingTxEffects(tx, existing.creatorId, updated, existing.service);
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
    await dispatchConfirmedBookingPostCapture(result.booking, result.existing);
  }

  return result;
}

/** Releases expired PENDING_PAYMENT locks so abandoned holds do not linger. */
export async function expireStalePendingBookings() {
  const now = new Date();
  const res = await prisma.appointmentBooking.updateMany({
    where: { status: "PENDING_PAYMENT", lockedUntil: { lt: now } },
    data: { status: "EXPIRED" },
  });
  return res.count;
}
