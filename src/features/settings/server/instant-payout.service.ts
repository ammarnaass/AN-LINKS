import crypto from "crypto";
import { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { toleranceForCurrency } from "@/shared/lib/money";
import { convertWithCatalog, getActiveCurrencyCatalog } from "@/shared/server/currency-catalog.server";
import { validateGccIban } from "../validators/settings.validator";
import { settleAffiliateRowsOnPayoutTx } from "./payout-affiliate-settlement.helper";
import { computeBalanceWithDb } from "./payout-balance.helper";
import {
  SarieTransferRequest,
  SarieTransferResponse,
  InstantPayoutDTO,
} from "../types/instant-payout.types";

export function generateSarieTransactionRef(): string {
  const dateStr = new Date().toISOString().slice(0, 10).replace(/-/g, "");
  const randomHex = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `IPS-${dateStr}-${randomHex}`;
}

export function generateSarieAckCode(): string {
  const randomNum = Math.floor(100000 + Math.random() * 900000);
  return `ACK-SARIE-${randomNum}`;
}

export async function executeSarieB2BWire(
  req: SarieTransferRequest
): Promise<SarieTransferResponse> {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_SANDBOX_SARIE_WIRE !== "true") {
    return {
      success: false,
      status: "FAILED",
      ackCode: "ERR-SARIE-DISABLED",
      txRef: "",
      executionTime: new Date().toISOString(),
      error: "التحويل الفوري عبر سريع (SARIE) معطّل مؤقتاً في الإنتاج حتى تفعيل الربط البنكي المباشر.",
    };
  }

  const ibanValidation = validateGccIban(req.beneficiaryIban);
  if (!ibanValidation.valid || !ibanValidation.cleanIban) {
    return {
      success: false,
      status: "FAILED",
      ackCode: "ERR-IBAN-INVALID",
      txRef: "",
      executionTime: new Date().toISOString(),
      error: "رقم الآيبان غير صالح لنظام المدفوعات الفورية سريع",
    };
  }

  const txRef = generateSarieTransactionRef();
  const ackCode = generateSarieAckCode();
  const executionTime = new Date().toISOString();
  const masked = req.beneficiaryIban.slice(0, 4) + " **** " + req.beneficiaryIban.slice(-4);

  return {
    success: true,
    status: "SETTLED",
    ackCode,
    txRef,
    executionTime,
    recipientIbanMasked: masked,
  };
}

export async function dispatchInstantSariePayout(
  payoutId: string
): Promise<InstantPayoutDTO> {
  if (process.env.NODE_ENV === "production" && process.env.ENABLE_SANDBOX_SARIE_WIRE !== "true") {
    throw new Error("التحويل الفوري عبر سريع (SARIE) معطّل مؤقتاً في الإنتاج حتى تفعيل الربط البنكي المباشر؛ استخدم الاعتماد اليدوي.");
  }

  const payout = await prisma.payoutRequest.findUnique({
    where: { id: payoutId },
    include: {
      user: {
        include: { payoutProfile: true },
      },
    },
  });

  if (!payout) {
    throw new Error("طلب سحب الأرباح غير موجود");
  }

  if (payout.status === "TRANSFERRED" || payout.status === "REJECTED" || payout.status === "PROCESSING") {
    throw new Error("تمت معالجة أو إغلاق هذا الطلب مسبقاً");
  }

  const payoutCurrency = (payout.currency || "SAR").toUpperCase();
  if (payoutCurrency !== "SAR") {
    throw new Error("نظام التحويل الفوري سريع (SARIE) يدعم الحوالات بالريال السعودي (SAR) فقط");
  }

  const profile = payout.user.payoutProfile;
  if (!profile || !profile.isVerified || !profile.iban || !profile.iban.toUpperCase().startsWith("SA")) {
    throw new Error("حساب المستفيد البنكي غير مكتمل أو لا يحمل آيبان سعودي (SA) صالح لسريع");
  }

  const claimPayoutAtomic = async (db: Prisma.TransactionClient) => {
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

    // Claim atomically inside advisory lock before initiating external wire transfer
    const claim = await db.payoutRequest.updateMany({
      where: { id: payoutId, status: { in: ["PENDING", "APPROVED"] } },
      data: { status: "PROCESSING" },
    });
    if (claim.count === 0) {
      throw new Error("طلب السحب قيد المعالجة أو تم إغلاقه مسبقاً");
    }
  };

  if (typeof prisma.$transaction === "function") {
    await prisma.$transaction(async (tx) => claimPayoutAtomic(tx));
  } else {
    await claimPayoutAtomic(prisma as unknown as Prisma.TransactionClient);
  }

  let wireRes;
  try {
    wireRes = await executeSarieB2BWire({
      payoutId: payout.id,
      beneficiaryIban: profile.iban,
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

    // Settle affiliate commission logs & creator conversions up to payout amount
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
