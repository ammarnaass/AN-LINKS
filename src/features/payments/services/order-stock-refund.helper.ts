import { prisma } from "@/shared/db";
import { executePspRefundIfLive } from "@/features/orders/server/order-refund.service";
import type { CaptureExpectedAmounts } from "./nfc-capture.helper";

export interface StockExhaustedParentOrder {
  id: string;
  creatorId: string;
  amount: number;
  currency: string;
  status: string;
  isSandbox: boolean;
  gatewayCode?: string | null;
  gatewayTxId?: string | null;
  clientReferenceId?: string | null;
}

/**
 * Atomically claims a stock-exhausted parent DigitalOrder (and pending child bumps) as REFUND_PENDING,
 * executes a live PSP refund for the captured gross total, and marks REFUNDED or audits failure.
 */
export async function handleParentOrderStockExhaustedRefund(params: {
  order: StockExhaustedParentOrder;
  totalGrossAmount: number;
  resolvedParentTx: string | null;
  expected?: CaptureExpectedAmounts;
}) {
  const { order, totalGrossAmount, resolvedParentTx, expected } = params;
  const orderApi = prisma.digitalOrder as unknown as {
    updateMany?: typeof prisma.digitalOrder.updateMany;
    update?: typeof prisma.digitalOrder.update;
  };
  const txPatch = resolvedParentTx ? { gatewayTxId: resolvedParentTx } : {};

  if (typeof orderApi.updateMany === "function") {
    const claim = await orderApi.updateMany({
      where: { id: order.id, status: { notIn: ["PAID", "REFUNDED", "REFUND_PENDING"] } },
      data: { status: "REFUND_PENDING", ...txPatch },
    });
    if (claim.count === 0) return { alreadyClosed: true as const, order };
    await orderApi.updateMany({
      where: { parentOrderId: order.id, status: "PENDING" },
      data: { status: "REFUND_PENDING", ...txPatch },
    });
  } else {
    await orderApi.update?.({ where: { id: order.id }, data: { status: "REFUND_PENDING", ...txPatch } });
  }

  const gatewayCode = expected?.gatewayCode || order.gatewayCode;
  const providerTxId = expected?.resolvedPaymentId?.trim() || resolvedParentTx || order.gatewayTxId;
  const pspRes = await executePspRefundIfLive({
    isSandbox: order.isSandbox,
    gatewayCode,
    gatewayTxId: providerTxId,
    clientReferenceId: order.clientReferenceId,
    amount: totalGrossAmount,
    currency: order.currency,
  });

  if (pspRes.ok) {
    if (typeof orderApi.updateMany === "function") {
      await orderApi.updateMany({
        where: { OR: [{ id: order.id }, { parentOrderId: order.id }], status: "REFUND_PENDING" },
        data: { status: "REFUNDED" },
      });
    } else {
      await orderApi.update?.({ where: { id: order.id }, data: { status: "REFUNDED" } });
    }
    return {
      alreadyPaid: false as const,
      stockExhaustedRefunded: true as const,
      order: { ...order, status: "REFUNDED" },
    };
  }

  await Promise.resolve(
    prisma.financialAuditLog?.create?.({
      data: {
        adminId: order.creatorId,
        action: "ORDER_OUT_OF_STOCK_REFUND_FAILED",
        entity: "DigitalOrder",
        entityId: order.id,
        details: {
          amount: totalGrossAmount,
          currency: order.currency || "SAR",
          gatewayCode: gatewayCode || null,
          providerTxId: providerTxId || null,
          error: pspRes.error || "PSP_REFUND_FAILED",
        },
      },
    })
  ).catch((err: unknown) => console.error("Out-of-stock order refund audit log failed:", order.id, err));

  return {
    alreadyPaid: false as const,
    stockExhaustedRefunded: false as const,
    order: { ...order, status: "REFUND_PENDING" },
  };
}
