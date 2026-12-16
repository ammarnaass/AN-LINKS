import { prisma } from "@/shared/db";
import { roundMoney } from "@/shared/lib/money";
import {
  executePspRefundIfLive,
  isSyntheticLocalTxId,
} from "@/features/payments/server";
import { reverseAffiliateConversionsTx } from "@/features/affiliate/server";
import type { OutOfStockBumpItem } from "@/shared/types/commerce.types";

export type { OutOfStockBumpItem };
export { executePspRefundIfLive, isSyntheticLocalTxId };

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

/** Refunds a paid digital order (and paid/pending-refund child bumps) via PSP and writes an idempotent ledger debit. */
export async function refundDigitalOrderByCreatorOrAdmin(
  params: RefundDigitalOrderParams
): Promise<RefundDigitalOrderResult> {
  const order = await prisma.digitalOrder.findUnique({ where: { id: params.orderId }, include: { product: { select: { id: true, title: true, salesCount: true } } } });
  if (!order) return { ok: false, refundedAmount: 0, error: "ORDER_NOT_FOUND" };
  if (!params.isAdmin && order.creatorId !== params.actorUserId) {
    return { ok: false, refundedAmount: 0, error: "UNAUTHORIZED" };
  }
  if (order.parentOrderId) {
    return { ok: false, refundedAmount: 0, error: "MUST_REFUND_PARENT_ORDER" };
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
  const refundedOrderIds = allRefundedOrders.map((i) => i.id);
  const totalRefundAmount = roundMoney(allRefundedOrders.reduce((sum, i) => sum + Math.max(0, i.amount), 0), order.currency);

  const pspRes = await executePspRefundIfLive({
    isSandbox: order.isSandbox,
    gatewayCode: order.gatewayCode,
    gatewayTxId: order.gatewayTxId,
    clientReferenceId: order.clientReferenceId,
    amount: totalRefundAmount,
    currency: order.currency,
  });
  if (!pspRes.ok) {
    try {
      await orderApi.updateMany?.({ where: { id: order.id, status: "REFUND_PENDING" }, data: { status: "PAID" } });
    } catch (err) {
      console.error("Failed reverting order from REFUND_PENDING to PAID:", order.id, err);
    }
    if (typeof prisma.financialAuditLog?.create === "function") {
      try {
        await prisma.financialAuditLog.create({
          data: { adminId: params.actorUserId, action: "ORDER_REFUND_FAILED", entity: "DigitalOrder", entityId: order.id, details: { error: pspRes.error || "PSP_REFUND_FAILED", amount: totalRefundAmount } },
        });
      } catch (err) {
        console.error("Failed recording ORDER_REFUND_FAILED audit:", order.id, err);
      }
    }
    return { ok: false, refundedAmount: 0, error: pspRes.error || "PSP_REFUND_FAILED" };
  }

  const totalReversedNet =
    roundMoney(capturedPaidOrders.reduce((sum, item) => sum + Math.max(0, typeof item.creatorNetAmount === "number" ? item.creatorNetAmount : item.amount), 0), order.currency);

  await prisma.$transaction(async (tx) => {
    if (!order.isSandbox && totalReversedNet > 0 && typeof tx?.$executeRawUnsafe === "function") {
      await tx.$executeRawUnsafe("SELECT pg_advisory_xact_lock(2002, hashtext($1))", order.creatorId);
    }
    const txOrderApi = tx.digitalOrder as unknown as { updateMany?: typeof tx.digitalOrder.updateMany };
    if (typeof txOrderApi.updateMany === "function") {
      await txOrderApi.updateMany({ where: { id: { in: refundedOrderIds }, status: { in: ["PAID", "REFUND_PENDING"] } }, data: { status: "REFUNDED" } });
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
    if (typeof tx.courseEnrollment?.updateMany === "function") {
      await tx.courseEnrollment.updateMany({ where: { orderId: { in: refundedOrderIds }, status: { not: "REVOKED" } }, data: { status: "REVOKED" } });
    }
    await reverseAffiliateConversionsTx(tx, { creatorId: order.creatorId, orderIds: refundedOrderIds });
    if (!order.isSandbox && totalReversedNet > 0 && typeof tx.creatorLedgerEntry?.upsert === "function") {
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `refund:order:${order.id}` },
        update: {},
        create: {
          userId: order.creatorId, type: "DEBIT", sourceType: "DIGITAL_ORDER", sourceId: order.id,
          amount: totalReversedNet, currency: order.currency,
          description: params.reason?.trim() ? `استرجاع طلب رقمي (${order.id}): ${params.reason.trim()}` : `استرجاع طلب رقمي: ${order.product?.title || order.productId}`,
          idempotencyKey: `refund:order:${order.id}`,
        },
      });
    }
  });
  return { ok: true, refundedAmount: totalRefundAmount };
}

/** Triggers targeted PSP refunds for out-of-stock child bumps and audits failures explicitly in FinancialAuditLog. */
export async function processOutOfStockBumpRefunds(bumps: OutOfStockBumpItem[]): Promise<void> {
  for (const bump of bumps) {
    const res = await executePspRefundIfLive({
      isSandbox: bump.isSandbox, gatewayCode: bump.gatewayCode, gatewayTxId: bump.gatewayTxId,
      clientReferenceId: bump.clientReferenceId, amount: bump.amount, currency: bump.currency,
    });
    if (res.ok && typeof prisma.digitalOrder?.update === "function") {
      await Promise.resolve(
        prisma.digitalOrder.update({ where: { id: bump.id }, data: { status: "REFUNDED" } })
      ).catch((err) => {
        console.error("Failed marking refunded out-of-stock bump:", bump.id, err);
      });
    } else if (!res.ok) {
      console.error("Out-of-stock bump PSP refund failed:", bump.id, res.error);
      if (typeof prisma.financialAuditLog?.create === "function" && bump.creatorId) {
        await Promise.resolve(
          prisma.financialAuditLog.create({
            data: {
              adminId: bump.creatorId,
              action: "OUT_OF_STOCK_BUMP_REFUND_FAILED",
              entity: "DigitalOrder",
              entityId: bump.id,
              details: { amount: bump.amount, currency: bump.currency || "SAR", gatewayCode: bump.gatewayCode || null, error: res.error || "PSP_REFUND_FAILED" },
            },
          })
        ).catch((err) => console.error("Failed recording bump refund audit:", bump.id, err));
      }
    }
  }
}
