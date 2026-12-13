import { prisma } from "@/shared/db";
import { executePspRefundIfLive } from "@/features/payments/server";

/** Auto-refunds a live paid booking whose slot was taken before late PSP capture, or audits refund failures. */
export async function handleLateBookingSlotConflictRefund(
  target: {
    id: string;
    creatorId: string;
    isSandbox: boolean;
    amountPaid: number;
    gatewayCode?: string | null;
    paymentId?: string | null;
    clientReferenceId?: string | null;
    service?: { currency?: string | null } | null;
  },
  resolvedPaymentId?: string | null
): Promise<void> {
  if (target.isSandbox || target.amountPaid <= 0) return;
  const currency = target.service?.currency || "SAR";
  const paymentId = resolvedPaymentId || target.paymentId;
  const res = await executePspRefundIfLive({
    isSandbox: target.isSandbox,
    gatewayCode: target.gatewayCode,
    paymentId,
    clientReferenceId: target.clientReferenceId,
    amount: target.amountPaid,
    currency,
  });

  if (res.ok) {
    if (typeof prisma.appointmentBooking?.update === "function") {
      await Promise.resolve(
        prisma.appointmentBooking.update({
          where: { id: target.id },
          data: {
            status: "EXPIRED",
            lockedUntil: null,
            cancelReason: "تعارض الموعد بعد انتهاء مهلة الدفع - تم الاسترجاع تلقائياً",
          },
        })
      ).catch((err) => console.error("Failed marking conflicted booking EXPIRED:", target.id, err));
    }
    return;
  }

  console.error("Late booking conflict PSP refund failed:", target.id, res.error);
  if (typeof prisma.financialAuditLog?.create === "function") {
    await Promise.resolve(
      prisma.financialAuditLog.create({
        data: {
          adminId: target.creatorId,
          action: "BOOKING_CONFLICT_REFUND_FAILED",
          entity: "AppointmentBooking",
          entityId: target.id,
          details: {
            amount: target.amountPaid,
            currency,
            gatewayCode: target.gatewayCode || null,
            paymentId: paymentId || null,
            error: res.error || "PSP_REFUND_FAILED",
          },
        },
      })
    ).catch((err) => console.error("Failed auditing booking conflict refund:", target.id, err));
  }
}
