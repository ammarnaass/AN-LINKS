import { prisma } from "@/shared/db";
import { refundLivePspPayment } from "@/features/payments/services/psp-refund.service";
import { normalizeCommissionToSar } from "@/features/affiliate/server/creator-affiliate-conversion.helper";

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
  creatorId?: string;
  amount: number;
  currency?: string | null;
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
  currency?: string | null;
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
    ...(params.currency && params.currency.toUpperCase() !== "SAR" ? { currency: params.currency } : {}),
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
  const refundedOrderIds = allRefundedOrders.map((i) => i.id);
  const totalRefundAmount = Math.round(allRefundedOrders.reduce((sum, i) => sum + Math.max(0, i.amount), 0) * 100) / 100;

  const pspRes = await executePspRefundIfLive({
    isSandbox: order.isSandbox,
    gatewayCode: order.gatewayCode,
    gatewayTxId: order.gatewayTxId,
    clientReferenceId: order.clientReferenceId,
    amount: totalRefundAmount,
    currency: order.currency,
  });
  if (!pspRes.ok) {
    await orderApi.updateMany?.({ where: { id: order.id, status: "REFUND_PENDING" }, data: { status: "PAID" } }).catch((err) => {
      console.error("Failed reverting order from REFUND_PENDING to PAID:", order.id, err);
    });
    if (typeof prisma.financialAuditLog?.create === "function") {
      await prisma.financialAuditLog.create({
        data: { adminId: params.actorUserId, action: "ORDER_REFUND_FAILED", entity: "DigitalOrder", entityId: order.id, details: { error: pspRes.error || "PSP_REFUND_FAILED", amount: totalRefundAmount } },
      }).catch((err) => console.error("Failed recording ORDER_REFUND_FAILED audit:", order.id, err));
    }
    return { ok: false, refundedAmount: 0, error: pspRes.error || "PSP_REFUND_FAILED" };
  }

  const totalReversedNet =
    Math.round(capturedPaidOrders.reduce((sum, item) => sum + Math.max(0, typeof item.creatorNetAmount === "number" ? item.creatorNetAmount : item.amount), 0) * 100) / 100;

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
    if (typeof tx.affiliateConversion?.findMany === "function") {
      const conversions = await tx.affiliateConversion.findMany({
        where: { orderId: { in: refundedOrderIds }, status: { not: "REJECTED" } },
        include: { link: { select: { id: true, affiliateUserId: true, affiliateCode: true } } },
      });
      for (const conv of Array.isArray(conversions) ? conversions : []) {
        if (typeof tx.affiliateConversion.updateMany === "function") {
          const rev = await tx.affiliateConversion.updateMany({ where: { id: conv.id, status: { not: "REJECTED" } }, data: { status: "REJECTED" } });
          if (rev?.count === 0) continue;
        }
        const convExt = conv as typeof conv & { link?: { id: string; affiliateUserId: string; affiliateCode: string } | null };
        if (convExt.link?.id && typeof tx.affiliateLink?.updateMany === "function") {
          const sarAmt = await normalizeCommissionToSar(conv.commissionAmount, conv.currency || "SAR");
          await tx.affiliateLink.updateMany({ where: { id: convExt.link.id, conversionsCount: { gt: 0 } }, data: { conversionsCount: { decrement: 1 } } });
          if (sarAmt > 0) {
            await tx.affiliateLink.updateMany({ where: { id: convExt.link.id, totalEarnedSar: { gte: sarAmt } }, data: { totalEarnedSar: { decrement: sarAmt } } });
          }
        }
        if (typeof tx.creatorLedgerEntry?.upsert === "function" && conv.commissionAmount > 0) {
          if (convExt.link?.affiliateUserId) {
            await tx.creatorLedgerEntry.upsert({
              where: { idempotencyKey: `refund:aff_credit:${conv.id}` },
              update: {},
              create: {
                userId: convExt.link.affiliateUserId, type: "DEBIT", sourceType: "REFUND", sourceId: conv.id,
                amount: conv.commissionAmount, currency: conv.currency || "SAR",
                description: `عكس عمولة تسويق بالعمولة لطلب مسترجع (${convExt.link.affiliateCode})`,
                idempotencyKey: `refund:aff_credit:${conv.id}`,
              },
            });
          }
          await tx.creatorLedgerEntry.upsert({
            where: { idempotencyKey: `refund:aff_deduction:${conv.id}` },
            update: {},
            create: {
              userId: order.creatorId, type: "CREDIT", sourceType: "ADJUSTMENT", sourceId: conv.id,
              amount: conv.commissionAmount, currency: conv.currency || "SAR",
              description: `إعادة استقطاع عمولة مسوق لطلب مسترجع (${order.id})`,
              idempotencyKey: `refund:aff_deduction:${conv.id}`,
            },
          });
        }
      }
    }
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
