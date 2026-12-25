import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { toleranceForCurrency } from "@/shared/lib/money";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { settleAffiliateRowsOnPayoutTx } from "./payout-affiliate-settlement.helper";
import { computeBalanceWithDb } from "./payout-balance.helper";
import {
  assertInstantPayoutEligible,
  executeSarieB2BWire,
  generateSarieAckCode,
  generateSarieTransactionRef,
  isSarieWireEnabled,
} from "./sarie-wire.helper";
import type { InstantPayoutDTO } from "../types/instant-payout.types";

export { generateSarieTransactionRef, generateSarieAckCode, executeSarieB2BWire };

async function claimPayoutAtomic(
  db: Prisma.TransactionClient,
  payout: { id: string; userId: string; amount: number }
) {
  if (typeof db?.$executeRawUnsafe === "function") {
    await db.$executeRawUnsafe("SELECT pg_advisory_xact_lock(2002, hashtext($1))", payout.userId);
  }

  if (
    typeof db.digitalOrder?.findMany === "function" &&
    typeof db.payoutRequest?.findMany === "function" &&
    typeof db.appointmentBooking?.findMany === "function"
  ) {
    const liveBalance = await computeBalanceWithDb(db, payout.userId, payout.id, "SAR");
    if (liveBalance.availableBalance + toleranceForCurrency("SAR") < payout.amount) {
      throw new Error("لم يعد الرصيد المتاح كافياً لتنفيذ الحوالة بعد خصم الاستردادات");
    }
  }

  const claim = await db.payoutRequest.updateMany({
    where: { id: payout.id, status: { in: ["PENDING", "APPROVED"] } },
    data: { status: "PROCESSING" },
  });
  if (claim.count === 0) {
    throw new Error("طلب السحب قيد المعالجة أو تم إغلاقه مسبقاً");
  }
}

export async function dispatchInstantSariePayout(payoutId: string): Promise<InstantPayoutDTO> {
  if (!isSarieWireEnabled()) {
    throw new Error("التحويل الفوري عبر سريع (SARIE) معطّل مؤقتاً في الإنتاج حتى تفعيل الربط البنكي المباشر؛ استخدم الاعتماد اليدوي.");
  }

  const payout = await prisma.payoutRequest.findUnique({
    where: { id: payoutId },
    include: { user: { include: { payoutProfile: true } } },
  });
  if (!payout) throw new Error("طلب سحب الأرباح غير موجود");

  const profile = assertInstantPayoutEligible(payout);

  if (typeof prisma.$transaction === "function") {
    await prisma.$transaction(async (tx) => claimPayoutAtomic(tx, payout));
  } else {
    await claimPayoutAtomic(prisma as unknown as Prisma.TransactionClient, payout);
  }

  let wireRes;
  try {
    wireRes = await executeSarieB2BWire({
      payoutId: payout.id,
      beneficiaryIban: profile.iban!,
      beneficiaryName: profile.beneficiaryName || "صانع محتوى",
      bankCode: profile.bankCode || "SA",
      bankName: profile.bankName || "البنك المحلي",
      amount: payout.amount,
      currency: "SAR",
      purposeCode: "COMM",
    });

    if (!wireRes.success || wireRes.status !== "SETTLED") {
      throw new Error(wireRes.error || "فشل إرسال الحوالة عبر شبكة سريع");
    }
  } catch (err) {
    await prisma.payoutRequest
      .updateMany({
        where: { id: payoutId, status: "PROCESSING" },
        data: { status: payout.status },
      })
      .catch(() => {});
    throw err;
  }

  const now = new Date();
  const catalog = await getActiveCurrencyCatalog();
  const baseAmount = convertWithCatalog(payout.amount, "SAR", catalog.baseCurrency, catalog);
  const fxRateApplied = catalog.numericRateMap.SAR || 3.7508;

  const updated = await prisma.$transaction(async (tx) => {
    const row = await tx.payoutRequest.update({
      where: { id: payoutId, status: "PROCESSING" },
      data: {
        status: "TRANSFERRED",
        payoutRail: "SARIE_INSTANT",
        transferReference: wireRes.txRef,
        sarieAckCode: wireRes.ackCode,
        sarieTxRef: wireRes.txRef,
        sarieExecutionTime: new Date(wireRes.executionTime),
        processedAt: now,
        settlementCurrency: "SAR",
        settlementAmount: payout.amount,
        baseCurrency: catalog.baseCurrency,
        baseAmount,
        fxRateApplied,
      },
    });

    await settleAffiliateRowsOnPayoutTx(tx, {
      userId: payout.userId,
      amount: payout.amount,
      payoutRef: wireRes.txRef,
    });

    return row;
  });

  return {
    payoutId: updated.id,
    userId: updated.userId,
    amount: updated.amount,
    currency: updated.currency,
    status: updated.status,
    payoutRail: updated.payoutRail,
    transferReference: updated.transferReference,
    sarieAckCode: updated.sarieAckCode,
    sarieTxRef: updated.sarieTxRef,
    sarieExecutionTime: updated.sarieExecutionTime?.toISOString() || null,
    processedAt: updated.processedAt?.toISOString() || null,
  };
}
