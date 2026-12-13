import type { Prisma } from "@prisma/client";
import { hasValidSubscriptionPeriod } from "@/shared/server";
import { refundLivePspPayment } from "@/features/payments/server";
import { prisma } from "@/shared/db";

/** Identify test/local/placeholder gateway transaction references that never call live PSPs. */
export function isSyntheticLocalTxId(invoice: {
  gatewayTxId: string | null;
  clientReferenceId?: string | null;
  gatewayCode?: string | null;
}): boolean {
  const txId = invoice.gatewayTxId?.trim();
  if (!txId) return true;
  if (invoice.clientReferenceId && txId === invoice.clientReferenceId) return true;
  if (/^tx_(sandbox|sub|test|mock|free)_/i.test(txId)) return true;
  if (invoice.gatewayCode && txId.startsWith(`tx_${invoice.gatewayCode.toLowerCase()}_`)) return true;
  return false;
}

/** Trigger live PSP refund when invoice points to a live gateway transaction ID. */
export async function executeLiveGatewayRefundIfNeeded(invoice: {
  id: string;
  gatewayCode: string;
  gatewayTxId: string | null;
  clientReferenceId?: string | null;
  amountTotal: number;
  currency: string;
}): Promise<void> {
  if (!invoice.gatewayTxId || isSyntheticLocalTxId(invoice)) return;
  const pg = await prisma.paymentGateway?.findUnique?.({
    where: { code: invoice.gatewayCode },
    select: { isTestMode: true, secretKeyEncrypted: true },
  });
  if (!pg || pg.isTestMode) return;

  const pspRefund = await refundLivePspPayment({
    gatewayCode: invoice.gatewayCode,
    secretKeyEncrypted: pg.secretKeyEncrypted,
    providerTxId: invoice.gatewayTxId,
    amount: invoice.amountTotal,
    currency: invoice.currency || "SAR",
  });
  if (!pspRefund.ok) {
    const invoiceApi = prisma.financialInvoice as unknown as { updateMany?: typeof prisma.financialInvoice.updateMany };
    if (typeof invoiceApi.updateMany === "function") {
      await invoiceApi.updateMany({ where: { id: invoice.id, status: "REFUND_PENDING" }, data: { status: "PAID" } }).catch(() => {});
    }
    throw new Error(pspRefund.error || "تعذر تنفيذ الاسترجاع لدى مزود الدفع الخارجي");
  }
}

/** Apply commission reversals, subscription downgrade, and NFC order refund updates inside transaction. */
export async function applyInvoiceRefundSideEffectsTx(
  tx: Prisma.TransactionClient,
  invoice: {
    id: string;
    invoiceNumber: string;
    userId: string;
    planId: string | null;
    currency: string;
    gatewayCode: string;
    gatewayTxId: string | null;
    clientReferenceId?: string | null;
    amountTotal: number;
  }
): Promise<void> {
  if (tx.affiliateCommissionLog?.findMany) {
    const commissions = await tx.affiliateCommissionLog.findMany({
      where: { invoiceId: invoice.id },
      select: { id: true, referrerId: true, commissionAmount: true, status: true },
    });
    for (const comm of commissions) {
      if (comm.status === "ESCROW" || comm.status === "CLEARED") {
        await tx.affiliateCommissionLog.updateMany({ where: { id: comm.id }, data: { status: "CANCELLED" } });
      } else if (comm.status === "PAID" && tx.creatorLedgerEntry?.upsert) {
        await tx.creatorLedgerEntry.upsert({
          where: { idempotencyKey: `refund_clawback:${comm.id}` },
          update: {},
          create: {
            userId: comm.referrerId,
            type: "DEBIT",
            sourceType: "REFUND",
            sourceId: invoice.id,
            amount: comm.commissionAmount,
            currency: invoice.currency,
            description: `استرداد عمولة إحالة لفاتورة مسترجعة ${invoice.invoiceNumber}`,
            idempotencyKey: `refund_clawback:${comm.id}`,
          },
        });
      }
    }
  }

  if (tx.userSubscription?.updateMany && invoice.planId) {
    await tx.userSubscription.updateMany({
      where: { userId: invoice.userId, planId: invoice.planId, status: { in: ["ACTIVE", "TRIAL"] } },
      data: { status: "CANCELED", cancelAtPeriodEnd: true },
    });
  }

  const isNfcInvoice = Boolean(invoice.gatewayTxId?.startsWith("nfc_") || invoice.clientReferenceId?.startsWith("nfc_"));
  if (isNfcInvoice && typeof tx.nfcCardOrder?.updateMany === "function") {
    const txIds = [invoice.gatewayTxId, invoice.clientReferenceId].filter((v): v is string => Boolean(v));
    if (txIds.length > 0) {
      await tx.nfcCardOrder.updateMany({
        where: {
          userId: invoice.userId,
          OR: [{ paymentTxId: { in: txIds } }, { gatewayCode: invoice.gatewayCode, amountTotal: invoice.amountTotal }],
          status: { not: "REFUNDED" },
        },
        data: { status: "REFUNDED" },
      });
    }
  }

  if (tx.user?.updateMany && invoice.planId) {
    const remainingSubs =
      typeof tx.userSubscription?.findMany === "function"
        ? await tx.userSubscription.findMany({
            where: { userId: invoice.userId, status: { in: ["ACTIVE", "TRIAL"] } },
            select: { status: true, billingCycle: true, currentPeriodEnd: true },
          })
        : [];
    const hasOtherActivePlan = Array.isArray(remainingSubs) ? remainingSubs.some((s) => hasValidSubscriptionPeriod(s)) : false;
    if (!hasOtherActivePlan) {
      await tx.user.updateMany({ where: { id: invoice.userId, role: "PRO" }, data: { role: "USER" } });
    }
  }
}
