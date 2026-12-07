import { prisma } from "@/shared/db";
import { executePspRefundIfLive } from "@/features/orders/server/order-refund.service";
import type { CaptureExpectedAmounts } from "@/features/payments/services/nfc-capture.helper";

export interface LateClosedBookingTarget {
  id: string;
  creatorId: string;
  status: string;
  isSandbox: boolean;
  amountPaid: number;
  gatewayCode?: string | null;
  paymentId?: string | null;
  clientReferenceId?: string | null;
  service?: { currency?: string | null } | null;
}

/** Idempotently refunds a live paid booking when a late PSP capture hits EXPIRED or CANCELLED. */
export async function refundLateClosedBookingIfLive(
  booking: LateClosedBookingTarget,
  expected?: CaptureExpectedAmounts
): Promise<{ refunded: boolean; failed?: boolean }> {
  if (booking.isSandbox || booking.amountPaid <= 0) return { refunded: false };

  const paymentId = expected?.resolvedPaymentId || booking.paymentId;
  const gatewayCode = expected?.gatewayCode || booking.gatewayCode;
  if (!paymentId || !gatewayCode) return { refunded: false };

  const [existingAudit, existingRefundLedger] = await Promise.all([
    Promise.resolve(prisma.financialAuditLog?.findFirst?.({ where: { entity: "AppointmentBooking", entityId: booking.id, action: "BOOKING_LATE_PAYMENT_REFUNDED" }, select: { id: true } })).catch(() => null),
    Promise.resolve(prisma.creatorLedgerEntry?.findFirst?.({ where: { idempotencyKey: `refund:booking:${booking.id}` }, select: { id: true } })).catch(() => null),
  ]);
  if (existingAudit || existingRefundLedger) return { refunded: false };

  const bookingApi = prisma.appointmentBooking as unknown as {
    updateMany?: typeof prisma.appointmentBooking.updateMany;
  };
  if (typeof bookingApi?.updateMany === "function") {
    const claim = await bookingApi.updateMany({
      where: { id: booking.id, status: { in: ["EXPIRED", "CANCELLED"] } },
      data: { status: "REFUND_PENDING", lockedUntil: null },
    });
    if (claim.count === 0) return { refunded: false };
  }

  const currency = booking.service?.currency || "SAR";
  const res = await executePspRefundIfLive({
    isSandbox: booking.isSandbox,
    gatewayCode,
    paymentId,
    clientReferenceId: booking.clientReferenceId,
    amount: booking.amountPaid,
    currency,
  });

  if (typeof bookingApi?.updateMany === "function") {
    await bookingApi
      .updateMany({
        where: { id: booking.id, status: "REFUND_PENDING" },
        data: res.ok
          ? { status: "CANCELLED", lockedUntil: null, cancelReason: "دفع متأخر بعد إغلاق الحجز - تم الاسترجاع تلقائياً" }
          : { status: booking.status },
      })
      .catch((err: unknown) => console.error("Failed updating late booking refund status:", booking.id, err));
  }

  await Promise.resolve(
    prisma.financialAuditLog?.create?.({
      data: {
        adminId: booking.creatorId,
        action: res.ok ? "BOOKING_LATE_PAYMENT_REFUNDED" : "BOOKING_LATE_PAYMENT_REFUND_FAILED",
        entity: "AppointmentBooking",
        entityId: booking.id,
        details: { amount: booking.amountPaid, currency, gatewayCode, paymentId, previousStatus: booking.status, error: res.error ?? null },
      },
    })
  ).catch((err: unknown) => console.error("Booking late-refund audit log error:", err));

  return res.ok ? { refunded: true } : { refunded: false, failed: true };
}
