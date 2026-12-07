import { prisma } from "@/shared/db";
import { Prisma } from "@prisma/client";
import type {
  AdminTransactionsQuery,
  AdminTransactionsResult,
  AdminTransactionItem,
  InvoiceRefundResult,
} from "../../types/admin.types";
import { logFinancialAudit } from "./audit.service";
import { refundLivePspPayment } from "@/features/payments/services/psp-webhooks.service";
import { hasValidSubscriptionPeriod } from "@/features/subscriptions/server";

export async function getAdminTransactions(
  query: AdminTransactionsQuery & { search?: string } = {}
): Promise<AdminTransactionsResult> {
  const rawPage = Number(query.page);
  const rawLimit = Number(query.limit);
  const page = Math.max(1, Number.isFinite(rawPage) ? rawPage : 1);
  const limit = Math.max(1, Math.min(100, Number.isFinite(rawLimit) ? rawLimit : 20));
  const skip = (page - 1) * limit;

  const where: Prisma.FinancialInvoiceWhereInput = {};
  if (query.status && query.status !== "all") where.status = query.status;
  if (query.gateway && query.gateway !== "all") where.gatewayCode = query.gateway;
  if (query.search?.trim()) {
    const s = query.search.trim();
    where.OR = [
      { invoiceNumber: { contains: s, mode: "insensitive" } },
      { user: { email: { contains: s, mode: "insensitive" } } },
      { user: { username: { contains: s, mode: "insensitive" } } },
    ];
  }

  const [invoices, total] = await Promise.all([
    prisma.financialInvoice.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: {
          select: {
            id: true,
            username: true,
            email: true,
            profile: { select: { displayName: true } },
          },
        },
      },
    }),
    prisma.financialInvoice.count({ where }),
  ]);

  const items: AdminTransactionItem[] = invoices.map((inv) => ({
    id: inv.id,
    invoiceNumber: inv.invoiceNumber,
    userId: inv.userId,
    customerName: inv.user?.profile?.displayName || inv.user?.username || "Unknown",
    customerEmail: inv.user?.email || "",
    amountSubtotal: inv.amountSubtotal,
    discountAmount: inv.discountAmount,
    taxAmount: inv.taxAmount,
    amountTotal: inv.amountTotal,
    currency: inv.currency,
    gatewayCode: inv.gatewayCode,
    gatewayTxId: inv.gatewayTxId,
    status: inv.status,
    pdfUrl: inv.pdfUrl,
    createdAt: inv.createdAt.toISOString(),
  }));

  return { items, total, page, limit, totalPages: Math.ceil(total / limit) };
}

function isSyntheticLocalTxId(invoice: {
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

export async function refundAdminInvoice(
  invoiceId: string,
  reason: string,
  adminId: string
): Promise<InvoiceRefundResult> {
  const invoice = await prisma.financialInvoice.findUnique({
    where: { id: invoiceId },
  });

  if (!invoice) {
    throw new Error(`الفاتورة غير موجودة: ${invoiceId}`);
  }

  if (invoice.status === "REFUNDED") {
    throw new Error("تم استرجاع هذه الفاتورة مسبقاً");
  }
  if (invoice.status === "REFUND_PENDING") {
    throw new Error("عملية استرجاع هذه الفاتورة قيد التنفيذ مسبقاً");
  }
  if (invoice.status !== "PAID") {
    throw new Error("لا يمكن استرجاع فاتورة غير مدفوعة");
  }

  const invoiceApi = prisma.financialInvoice as unknown as {
    updateMany?: typeof prisma.financialInvoice.updateMany;
  };
  if (typeof invoiceApi.updateMany === "function") {
    const claim = await invoiceApi.updateMany({
      where: { id: invoiceId, status: "PAID" },
      data: { status: "REFUND_PENDING" },
    });
    if (claim.count === 0) {
      throw new Error("تم بدء استرجاع هذه الفاتورة مسبقاً");
    }
  }

  if (invoice.gatewayTxId && !isSyntheticLocalTxId(invoice)) {
    const pg = await prisma.paymentGateway?.findUnique?.({
      where: { code: invoice.gatewayCode },
      select: { isTestMode: true, secretKeyEncrypted: true },
    });
    if (pg && !pg.isTestMode) {
      const pspRefund = await refundLivePspPayment({
        gatewayCode: invoice.gatewayCode,
        secretKeyEncrypted: pg.secretKeyEncrypted,
        providerTxId: invoice.gatewayTxId,
        amount: invoice.amountTotal,
        currency: invoice.currency || "SAR",
      });
      if (!pspRefund.ok) {
        if (typeof invoiceApi.updateMany === "function") {
          await invoiceApi.updateMany({ where: { id: invoiceId, status: "REFUND_PENDING" }, data: { status: "PAID" } }).catch(() => {});
        }
        throw new Error(pspRefund.error || "تعذر تنفيذ الاسترجاع لدى مزود الدفع الخارجي");
      }
    }
  }

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.financialInvoice.update({
      where: { id: invoiceId },
      data: { status: "REFUNDED" },
    });

    if (tx.affiliateCommissionLog?.findMany) {
      const commissions = await tx.affiliateCommissionLog.findMany({
        where: { invoiceId },
        select: { id: true, referrerId: true, commissionAmount: true, status: true },
      });
      for (const comm of commissions) {
        if (comm.status === "ESCROW" || comm.status === "CLEARED") {
          await tx.affiliateCommissionLog.updateMany({
            where: { id: comm.id },
            data: { status: "CANCELLED" },
          });
        } else if (comm.status === "PAID" && tx.creatorLedgerEntry?.upsert) {
          await tx.creatorLedgerEntry.upsert({
            where: { idempotencyKey: `refund_clawback:${comm.id}` },
            update: {},
            create: {
              userId: comm.referrerId,
              type: "DEBIT",
              sourceType: "REFUND",
              sourceId: invoiceId,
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
    const isNfcInvoice = Boolean(
      invoice.gatewayTxId?.startsWith("nfc_") || invoice.clientReferenceId?.startsWith("nfc_")
    );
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
      const hasOtherActivePlan = Array.isArray(remainingSubs)
        ? remainingSubs.some((s) => hasValidSubscriptionPeriod(s))
        : false;
      if (!hasOtherActivePlan) {
        await tx.user.updateMany({
          where: { id: invoice.userId, role: "PRO" },
          data: { role: "USER" },
        });
      }
    }

    return row;
  });

  await logFinancialAudit(adminId, "REFUND_INVOICE", "FinancialInvoice", invoiceId, {
    reason,
    amount: invoice.amountTotal,
    invoiceNumber: invoice.invoiceNumber,
  });

  return {
    success: true,
    invoiceId: updated.id,
    status: updated.status,
    refundedAmount: updated.amountTotal,
    message: "تم استرجاع الفاتورة بنجاح",
  };
}
