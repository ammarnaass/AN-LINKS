import crypto from "crypto";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { executePspRefundIfLive } from "@/features/orders/server/order-refund.service";
import { reverseAffiliateConversionsTx } from "@/features/affiliate/server/creator-affiliate-conversion.helper";
import { enqueueBookingWebhookTx } from "./booking-notifications.service";
import { isValidSafeHttpsUrl } from "../validators/appointments.validator";
export {
  deriveBookingManageToken,
  verifyBookingOrHashManageToken,
} from "./booking-manage-token.helper";

export function hashManageToken(rawToken: string): string {
  return crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
}

export function createManageTokenPair() {
  const rawToken = crypto.randomBytes(24).toString("hex");
  const tokenHash = hashManageToken(rawToken);
  return { rawToken, tokenHash };
}

export function verifyManageToken(rawToken: string, storedHash?: string | null): boolean {
  if (!rawToken || !storedHash) return false;
  const candidate = hashManageToken(rawToken);
  const a = Buffer.from(candidate, "hex");
  const b = Buffer.from(storedHash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

export function generateMeetingUrl(
  customUrl?: string | null,
  meetingType = "ONLINE"
): string | null {
  if (meetingType === "PHONE" || meetingType === "IN_PERSON") return null;
  if (isValidSafeHttpsUrl(customUrl)) return customUrl!.trim();
  const token = crypto.randomBytes(8).toString("hex");
  return `https://meet.jit.si/ANLinks-${token}`;
}

export async function acquireCreatorBookingLock(
  tx: { $executeRawUnsafe?: (query: string, ...values: unknown[]) => Promise<unknown> },
  creatorId: string
) {
  if (typeof tx?.$executeRawUnsafe === "function") {
    await tx.$executeRawUnsafe(
      "SELECT pg_advisory_xact_lock(1001, hashtext($1))",
      creatorId
    );
  }
}

export interface PaidBookingCancelTarget {
  id: string;
  creatorId: string;
  serviceId: string;
  clientName: string;
  status: string;
  isSandbox: boolean;
  amountPaid: number;
  creatorNetAmount: number;
  gatewayCode?: string | null;
  paymentId?: string | null;
  clientReferenceId?: string | null;
  service?: { title?: string | null; currency?: string | null } | null;
}

/** Atomically claims a CONFIRMED paid booking inside TX1 before releasing the lock for live PSP refund. */
export async function claimConfirmedBookingForRefundTx(
  tx: Prisma.TransactionClient,
  bookingId: string
): Promise<void> {
  const api = tx.appointmentBooking as unknown as { updateMany?: typeof tx.appointmentBooking.updateMany };
  if (typeof api.updateMany === "function") {
    const claim = await api.updateMany({ where: { id: bookingId, status: "CONFIRMED" }, data: { status: "CANCELLED" } });
    if (claim.count === 0) throw new Error("ALREADY_CANCELLED");
  } else {
    await tx.appointmentBooking.update({ where: { id: bookingId }, data: { status: "CANCELLED" } });
  }
}

/** Runs live PSP refund outside $transaction after TX1 claim, restoring CONFIRMED on failure or finalizing CANCELLED + DEBIT ledger in TX2. */
export async function finalizePaidBookingCancelWithRefund<T extends PaidBookingCancelTarget>(
  booking: T,
  reasonText: string
): Promise<T> {
  const pspRes = await executePspRefundIfLive({
    isSandbox: booking.isSandbox,
    gatewayCode: booking.gatewayCode,
    paymentId: booking.paymentId,
    clientReferenceId: booking.clientReferenceId,
    amount: booking.amountPaid,
    currency: booking.service?.currency || "SAR",
  });

  if (!pspRes.ok) {
    await prisma.$transaction(async (tx) => {
      const api = tx.appointmentBooking as unknown as { updateMany?: typeof tx.appointmentBooking.updateMany };
      if (typeof api.updateMany === "function") {
        await api.updateMany({ where: { id: booking.id, status: "CANCELLED" }, data: { status: "CONFIRMED" } });
      } else {
        await tx.appointmentBooking.update({ where: { id: booking.id }, data: { status: "CONFIRMED" } });
      }
    });
    throw new Error(pspRes.error || "تعذر تنفيذ الاسترجاع لدى مزود الدفع الخارجي");
  }

  return await prisma.$transaction(async (tx) => {
    if (
      !booking.isSandbox &&
      booking.creatorNetAmount > 0 &&
      typeof (tx as { $executeRawUnsafe?: (q: string, ...v: unknown[]) => Promise<unknown> })?.$executeRawUnsafe ===
        "function"
    ) {
      await (tx as { $executeRawUnsafe: (q: string, ...v: unknown[]) => Promise<unknown> }).$executeRawUnsafe(
        "SELECT pg_advisory_xact_lock(2002, hashtext($1))",
        booking.creatorId
      );
    }

    const updated = await tx.appointmentBooking.update({
      where: { id: booking.id },
      data: { status: "CANCELLED", lockedUntil: null, cancelReason: reasonText },
      include: { service: true },
    });

    if (typeof tx.creatorLedgerEntry?.upsert === "function" && booking.creatorNetAmount > 0) {
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `refund:booking:${booking.id}` },
        update: {},
        create: {
          userId: booking.creatorId,
          type: "DEBIT",
          sourceType: "APPOINTMENT_BOOKING",
          sourceId: booking.id,
          amount: booking.creatorNetAmount,
          currency: booking.service?.currency || "SAR",
          description: `استرجاع حجز موعد ملغى: ${booking.service?.title || booking.serviceId}`,
          idempotencyKey: `refund:booking:${booking.id}`,
        },
      });
    }

    await reverseAffiliateConversionsTx(tx, {
      creatorId: booking.creatorId,
      bookingId: booking.id,
    });

    await enqueueBookingWebhookTx(tx, booking.creatorId, "booking.cancelled", {
      bookingId: updated.id,
      clientName: updated.clientName,
      cancelReason: updated.cancelReason,
    });
    return updated as unknown as T;
  });
}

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
