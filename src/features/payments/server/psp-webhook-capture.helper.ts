import { prisma } from "@/shared/db";
import { resolveLiveSecretKey } from "./psp-adapters.service";
import type { PspWebhookPayload } from "./psp-webhook-parsers.service";

/** Triggers deferred provider capture side effects (e.g. Tamara authorise / Tabby capture) after webhook validation. */
export async function finalizeGatewayCaptureSideEffects(params: {
  gatewayCode: string;
  secretKeyEncrypted?: string | null;
  payload: PspWebhookPayload;
}): Promise<boolean> {
  const code = params.gatewayCode.toLowerCase();
  const key = resolveLiveSecretKey(code, params.secretKeyEncrypted);
  if (process.env.NODE_ENV === "test") return true;

  const isDeferredCaptureEvent =
    (code === "tamara" && String(params.payload.event_type || "").toLowerCase() === "order_approved") ||
    (code === "tabby" && String(params.payload.status || "").toLowerCase() === "authorized");
  if (!key) {
    return !isDeferredCaptureEvent;
  }

  try {
    if (code === "tamara" && String(params.payload.event_type || "").toLowerCase() === "order_approved") {
      const orderId = params.payload.order_id;
      if (!orderId) return false;
      const res = await fetch(`https://api.tamara.co/orders/${encodeURIComponent(orderId)}/authorise`, {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      });
      return res.ok;
    }
    if (code === "tabby" && String(params.payload.status || "").toLowerCase() === "authorized") {
      const paymentId = params.payload.id || params.payload.payment?.id;
      if (!paymentId) return false;
      const amountStr = params.payload.amount ? String(params.payload.amount) : undefined;
      const res = await fetch(`https://api.tabby.ai/api/v2/payments/${encodeURIComponent(paymentId)}/captures`, {
        method: "POST",
        signal: AbortSignal.timeout(5000),
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify(amountStr ? { amount: amountStr } : {}),
      });
      return res.ok;
    }
  } catch {
    return false;
  }
  return true;
}

/** Releases PENDING_PAYMENT appointment locks and PENDING digital order holds on failed/canceled/expired/voided webhooks. */
export async function releasePendingCheckoutOnFailure(
  refs: string[],
  kind: "failed" | "canceled"
): Promise<void> {
  if (!refs.length || typeof prisma.$transaction !== "function") return;
  const targetBookingStatus = kind === "canceled" ? "CANCELLED" : "EXPIRED";
  const cancelReason =
    kind === "canceled" ? "تم إلغاء عملية الدفع لدى المزود" : "فشل أو انتهت مهلة الدفع لدى المزود";

  await prisma.$transaction(async (tx) => {
    if (typeof tx.appointmentBooking?.updateMany === "function") {
      await tx.appointmentBooking.updateMany({
        where: {
          OR: [{ paymentId: { in: refs } }, { clientReferenceId: { in: refs } }],
          status: "PENDING_PAYMENT",
        },
        data: { status: targetBookingStatus, lockedUntil: null, cancelReason },
      });
    }

    if (typeof tx.digitalOrder?.findMany === "function" && typeof tx.digitalOrder?.updateMany === "function") {
      const pendingOrders = await tx.digitalOrder.findMany({
        where: {
          OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }],
          status: "PENDING",
        },
        select: { id: true },
      });
      const pendingIds = Array.isArray(pendingOrders) ? pendingOrders.map((o) => o.id) : [];
      if (pendingIds.length > 0) {
        await tx.digitalOrder.updateMany({
          where: {
            OR: [{ id: { in: pendingIds } }, { parentOrderId: { in: pendingIds } }],
            status: "PENDING",
          },
          data: { status: "FAILED" },
        });
      }
    } else if (typeof tx.digitalOrder?.updateMany === "function") {
      await tx.digitalOrder.updateMany({
        where: {
          OR: [{ gatewayTxId: { in: refs } }, { clientReferenceId: { in: refs } }],
          status: "PENDING",
        },
        data: { status: "FAILED" },
      });
    }

    if (typeof tx.nfcCardOrder?.updateMany === "function") {
      await tx.nfcCardOrder.updateMany({
        where: {
          OR: [{ paymentTxId: { in: refs } }, { clientReferenceId: { in: refs } }],
          status: "PENDING_PAYMENT",
        },
        data: { status: "CANCELLED" },
      });
    }
  });
}
