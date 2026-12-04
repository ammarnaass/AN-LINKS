import crypto from "crypto";
import { prisma } from "@/shared/db";
import { validateGccIban } from "../validators/settings.validator";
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

  const profile = payout.user.payoutProfile;
  if (!profile || !profile.isVerified || !profile.iban) {
    throw new Error("حساب المستفيد البنكي غير مكتمل أو غير مؤكد");
  }

  // Claim atomically before initiating external wire transfer to prevent double-dispatch races
  const claim = await prisma.payoutRequest.updateMany({
    where: { id: payoutId, status: { in: ["PENDING", "APPROVED"] } },
    data: { status: "PROCESSING" },
  });
  if (claim.count === 0) {
    throw new Error("طلب السحب قيد المعالجة أو تم إغلاقه مسبقاً");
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
      },
    });

    // Settle affiliate rows up to amount if any
    if (typeof tx.affiliateCommissionLog?.findMany === "function") {
      const clearedLogs = await tx.affiliateCommissionLog.findMany({
        where: { referrerId: payout.userId, status: "CLEARED" },
        orderBy: { createdAt: "asc" },
        select: { id: true, commissionAmount: true },
      });
      let remaining = payout.amount;
      const settledIds: string[] = [];
      for (const entry of clearedLogs) {
        if (entry.commissionAmount <= remaining + 0.001) {
          settledIds.push(entry.id);
          remaining = Math.round((remaining - entry.commissionAmount) * 100) / 100;
        } else {
          break;
        }
      }
      if (settledIds.length > 0) {
        await tx.affiliateCommissionLog.updateMany({
          where: { id: { in: settledIds } },
          data: { status: "PAID", paidAt: now },
        });
      }
    }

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
