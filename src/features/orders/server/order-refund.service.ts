import { prisma } from "@/shared/db";
import { refundLivePspPayment } from "@/features/payments/services/psp-refund.service";

export interface RefundDigitalOrderParams {
  orderId: string;
  actorUserId: string;
  isAdmin?: boolean;
  reason?: string;
}

export interface RefundDigitalOrderResult {
  ok: boolean;
  refundedAmount: number;
  error?: string;
}

export interface OutOfStockBumpItem {
  id: string;
  amount: number;
  isSandbox: boolean;
  gatewayCode?: string | null;
  gatewayTxId?: string | null;
  clientReferenceId?: string | null;
}

/** Checks whether a transaction reference is synthetic/local rather than a live PSP payment ID. */
export function isSyntheticLocalTxId(record: {
  gatewayTxId?: string | null;
  paymentId?: string | null;
  clientReferenceId?: string | null;
  gatewayCode?: string | null;
}): boolean {
  const txId = (record.gatewayTxId ?? record.paymentId)?.trim();
  if (!txId) return true;
  if (record.clientReferenceId && txId === record.clientReferenceId.trim()) return true;
  if (record.gatewayCode?.toLowerCase() === "free") return true;
  if (/^(tx_(sandbox|sub|test|mock|free)_|ord_)/i.test(txId)) return true;
  if (/^pay_[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(txId)) return true;
  if (record.gatewayCode && txId.startsWith(`tx_${record.gatewayCode.toLowerCase()}_`)) return true;
  return false;
}

/** Executes a live PSP refund when the payment is non-sandbox and backed by a live gateway tx. */
export async function executePspRefundIfLive(params: {
  isSandbox: boolean;
  gatewayCode?: string | null;
  gatewayTxId?: string | null;
  paymentId?: string | null;
  clientReferenceId?: string | null;
  amount: number;
}): Promise<{ ok: boolean; error?: string }> {
  if (params.isSandbox || params.amount <= 0) return { ok: true };
  const gatewayCode = params.gatewayCode?.trim() || "";
  const providerTxId = (params.gatewayTxId ?? params.paymentId)?.trim() || "";
  if (!gatewayCode || !providerTxId || isSyntheticLocalTxId(params)) return { ok: true };

  const pg = await prisma.paymentGateway?.findUnique?.({
    where: { code: gatewayCode },
    select: { isTestMode: true, secretKeyEncrypted: true },
  });
  if (pg?.isTestMode) return { ok: true };

  return refundLivePspPayment({
    gatewayCode,
    secretKeyEncrypted: pg?.secretKeyEncrypted,
    providerTxId,
    amount: params.amount,
  });
}

/** Refunds a paid digital order (and paid/pending-refund child bumps) via PSP and writes an idempotent ledger debit. */
export async function refundDigitalOrderByCreatorOrAdmin(
  params: RefundDigitalOrderParams
): Promise<RefundDigitalOrderResult> {
  const order = await prisma.digitalOrder.findUnique({ where: { id: params.orderId }, include: { product: { select: { id: true, title: true, salesCount: true } } } });
  if (!order) return { ok: false, refundedAmount: 0, error: "ORDER_NOT_FOUND" };
  if (!params.isAdmin && order.creatorId !== params.actorUserId) {
    return { ok: false, refundedAmount: 0, error: "UNAUTHORIZED" };
  }
  if (order.status === "REFUNDED") return { ok: false, refundedAmount: 0, error: "ALREADY_REFUNDED" };
  if (order.status === "REFUND_PENDING") return { ok: false, refundedAmount: 0, error: "REFUND_IN_PROGRESS" };
  if (order.status !== "PAID") return { ok: false, refundedAmount: 0, error: "INVALID_ORDER_STATUS" };

  const rawChildBumps = typeof prisma.digitalOrder.findMany === "function"
    ? await prisma.digitalOrder.findMany({ where: { parentOrderId: order.id, status: { in: ["PAID", "REFUND_PENDING"] } }, include: { product: { select: { id: true, title: true, salesCount: true } } } })
    : [];
  const childBumps = Array.isArray(rawChildBumps) ? rawChildBumps : [];
  const paidBumps = childBumps.filter((b) => b.status === "PAID");
  const pendingRefundBumps = childBumps.filter((b) => b.status === "REFUND_PENDING");

  const orderApi = prisma.digitalOrder as unknown as { updateMany?: typeof prisma.digitalOrder.updateMany };
  if (typeof orderApi.updateMany === "function") {
    const lock = await orderApi.updateMany({ where: { id: order.id, status: "PAID" }, data: { status: "REFUND_PENDING" } });
    if (lock.count === 0) return { ok: false, refundedAmount: 0, error: "ALREADY_REFUNDED" };
  }

  const allRefundedOrders = [order, ...paidBumps, ...pendingRefundBumps];
  const capturedPaidOrders = [order, ...paidBumps];
  const totalRefundAmount = Math.round(allRefundedOrders.reduce((sum, i) => sum + Math.max(0, i.amount), 0) * 100) / 100;

  const pspRes = await executePspRefundIfLive({
    isSandbox: order.isSandbox,
    gatewayCode: order.gatewayCode,
    gatewayTxId: order.gatewayTxId,
    clientReferenceId: order.clientReferenceId,
    amount: totalRefundAmount,
  });
  if (!pspRes.ok) {
    await orderApi.updateMany?.({ where: { id: order.id, status: "REFUND_PENDING" }, data: { status: "PAID" } }).catch(() => {});
    return { ok: false, refundedAmount: 0, error: pspRes.error || "PSP_REFUND_FAILED" };
  }

  const totalReversedNet =
    Math.round(
      capturedPaidOrders.reduce((sum, item) => {
        const net = typeof item.creatorNetAmount === "number" ? item.creatorNetAmount : item.amount;
        return sum + Math.max(0, net);
      }, 0) * 100
    ) / 100;

  await prisma.$transaction(async (tx) => {
    const txOrderApi = tx.digitalOrder as unknown as { updateMany?: typeof tx.digitalOrder.updateMany };
    if (typeof txOrderApi.updateMany === "function") {
      await txOrderApi.updateMany({
        where: { id: { in: allRefundedOrders.map((i) => i.id) }, status: { in: ["PAID", "REFUND_PENDING"] } },
        data: { status: "REFUNDED" },
      });
    } else {
      for (const item of allRefundedOrders) {
        await tx.digitalOrder.update({ where: { id: item.id }, data: { status: "REFUNDED" } });
      }
    }

    if (!order.isSandbox && typeof tx.digitalProduct?.updateMany === "function") {
      for (const item of capturedPaidOrders) {
        await tx.digitalProduct.updateMany({ where: { id: item.productId, salesCount: { gt: 0 } }, data: { salesCount: { decrement: 1 } } });
      }
    }

    if (!order.isSandbox && totalReversedNet > 0 && typeof tx.creatorLedgerEntry?.upsert === "function") {
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `refund:order:${order.id}` },
        update: {},
        create: {
          userId: order.creatorId,
          type: "DEBIT",
          sourceType: "DIGITAL_ORDER",
          sourceId: order.id,
          amount: totalReversedNet,
          currency: order.currency,
          description: params.reason?.trim()
            ? `استرجاع طلب رقمي (${order.id}): ${params.reason.trim()}`
            : `استرجاع طلب رقمي: ${order.product?.title || order.productId}`,
          idempotencyKey: `refund:order:${order.id}`,
        },
      });
    }
  });

  return { ok: true, refundedAmount: totalRefundAmount };
}

/** Triggers targeted PSP refunds for out-of-stock child bumps and marks completed/sandbox/free ones REFUNDED. */
export async function processOutOfStockBumpRefunds(bumps: OutOfStockBumpItem[]): Promise<void> {
  for (const bump of bumps) {
    const res = await executePspRefundIfLive({
      isSandbox: bump.isSandbox,
      gatewayCode: bump.gatewayCode,
      gatewayTxId: bump.gatewayTxId,
      clientReferenceId: bump.clientReferenceId,
      amount: bump.amount,
    });
    if (res.ok && typeof prisma.digitalOrder?.update === "function") {
      await prisma.digitalOrder.update({ where: { id: bump.id }, data: { status: "REFUNDED" } }).catch(() => {});
    }
  }
}
