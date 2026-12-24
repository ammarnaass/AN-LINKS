import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { convertMoney, roundMoney } from "@/shared/lib/money";
import { computeVatBreakdown } from "@/shared/lib/zatca-tlv";
import { logFinancialAudit } from "@/shared/lib/financial-audit.server";
import { getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { computeSubscriptionPeriodEnd, normalizeBillingCycle } from "@/features/subscriptions/server";
import type {
  AdminManualPaymentPayload,
  AdminUserSubscriptionSummary,
} from "../types/admin.types";
import {
  AdminSubscriptionError,
  recomputeNonAdminSubscriptionRole,
  resolveGrantExpiresAt,
  syncSubscriptionEdgeRoleOnly,
} from "./admin-user-subscription.helper";
import { loadUserSummaryTx } from "./admin-subscribers-list.service";

/** Record an external/manual payment invoice (`MANUAL_ADMIN`) and activate the user's paid subscription. */
export async function recordManualPaidSubscription(
  targetUserId: string,
  input: AdminManualPaymentPayload,
  adminId: string
): Promise<AdminUserSubscriptionSummary> {
  const slug = String(input.planSlug || "").trim().toLowerCase();
  const amountPaid = Number(input.amountPaid);
  const currency = String(input.currency || "USD").trim().toUpperCase();
  const ref = String(input.paymentReference || "").trim();
  const idemKey = String(input.idempotencyKey || "").trim();

  if (!slug || slug === "free") throw new AdminSubscriptionError("التحصيل اليدوي مخصص للباقات المدفوعة فقط", 400);
  if (!Number.isFinite(amountPaid) || amountPaid <= 0) throw new AdminSubscriptionError("المبلغ المدفوع يجب أن يكون أكبر من الصفر", 400);
  if (!ref) throw new AdminSubscriptionError("رقم المرجع الخارجي للدفعة مطلوب", 400);
  if (!idemKey) throw new AdminSubscriptionError("معرّف عدم التكرار (idempotencyKey) مطلوب", 400);

  const catalog = await getActiveCurrencyCatalog();
  const currSpec = catalog.rateMap[currency];
  if (!currSpec) throw new AdminSubscriptionError(`عملة غير مدعومة: ${currency}`, 400);

  const cycle = normalizeBillingCycle(input.billingCycle);
  const now = new Date();
  const periodEnd = input.expiresAt ? resolveGrantExpiresAt("CUSTOM", input.expiresAt, undefined, now)! : computeSubscriptionPeriodEnd(now, cycle);
  const roundedTotal = roundMoney(amountPaid, currency, currSpec.decimals);
  const sarRate = catalog.numericRateMap.SAR || 3.7508;
  const targetRate = currSpec.exchangeRateToUSD || 1;
  const fxRateToSar = currency === "SAR" ? 1.0 : sarRate / targetRate;
  const vat = computeVatBreakdown({ netSubtotal: roundedTotal, currency, fxRateToSar, vatRateOverride: 0, timestamp: now });
  const baseAmount = convertMoney({ amount: roundedTotal, fromCurrency: currency, toCurrency: catalog.baseCurrency, rates: catalog.numericRateMap });

  const { username, nextRole } = await prisma.$transaction(async (tx) => {
    const user = await tx.user.findUnique({ where: { id: targetUserId }, select: { id: true, username: true, isDeleted: true } });
    if (!user || user.isDeleted) throw new AdminSubscriptionError("المستخدم غير موجود أو محذوف", 404);

    const dup = await tx.financialInvoice.findUnique({ where: { clientReferenceId: idemKey } });
    if (dup) {
      const roleCurrent = await recomputeNonAdminSubscriptionRole(tx, targetUserId, now);
      return { username: user.username, nextRole: roleCurrent };
    }

    const plan = await tx.subscriptionPlan.findUnique({ where: { slug }, select: { id: true, slug: true } });
    if (!plan) throw new AdminSubscriptionError(`الباقة غير موجودة: ${slug}`, 404);

    const prevSub = await tx.userSubscription.findUnique({ where: { userId: targetUserId } });
    const invoiceNumber = `INV-${Date.now()}-${crypto.randomBytes(2).toString("hex").toUpperCase()}`;
    const syntheticTxId = `tx_manual_${crypto.randomUUID()}`;

    await tx.financialInvoice.create({
      data: {
        invoiceNumber,
        userId: targetUserId,
        planId: plan.id,
        billingCycle: cycle,
        amountSubtotal: roundedTotal,
        discountAmount: 0,
        vatRate: 0,
        taxAmount: vat.taxAmount,
        amountTotal: roundedTotal,
        currency,
        presentmentCurrency: currency,
        presentmentAmount: roundedTotal,
        settlementCurrency: currency,
        settlementAmount: roundedTotal,
        baseCurrency: catalog.baseCurrency,
        baseAmount,
        fxRateApplied: targetRate,
        gatewayCode: "MANUAL_ADMIN",
        gatewayTxId: syntheticTxId,
        clientReferenceId: idemKey,
        isSandbox: false,
        status: "PAID",
        paidAt: now,
      },
    });

    await tx.userSubscription.upsert({
      where: { userId: targetUserId },
      create: {
        userId: targetUserId,
        planId: plan.id,
        status: "ACTIVE",
        billingCycle: cycle,
        currency,
        amountPaid: roundedTotal,
        gatewayCode: "MANUAL_ADMIN",
        gatewaySubscriptionId: null,
        isSandbox: false,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
      },
      update: {
        planId: plan.id,
        status: "ACTIVE",
        billingCycle: cycle,
        currency,
        amountPaid: roundedTotal,
        gatewayCode: "MANUAL_ADMIN",
        gatewaySubscriptionId: null,
        isSandbox: false,
        currentPeriodStart: now,
        currentPeriodEnd: periodEnd,
        cancelAtPeriodEnd: false,
      },
    });

    const roleAfter = await recomputeNonAdminSubscriptionRole(tx, targetUserId, now);
    await logFinancialAudit(
      adminId,
      "ADMIN_MANUAL_PAID_SUBSCRIPTION",
      "UserSubscription",
      targetUserId,
      {
        planSlug: plan.slug,
        billingCycle: cycle,
        currency,
        amountPaid: roundedTotal,
        paymentReference: ref,
        notes: input.notes || null,
        previousGatewayCode: prevSub?.gatewayCode ?? null,
        previousGatewaySubId: prevSub?.gatewaySubscriptionId ?? null,
      },
      tx
    );
    return { username: user.username, nextRole: roleAfter };
  }, { timeout: 15000, maxWait: 5000 });

  await syncSubscriptionEdgeRoleOnly(targetUserId, nextRole);
  return loadUserSummaryTx(targetUserId, username);
}
