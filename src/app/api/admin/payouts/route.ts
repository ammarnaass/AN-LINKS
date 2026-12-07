import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { dispatchInstantSariePayout } from "@/features/settings/server/instant-payout.service";
import { processAutomatedPayout } from "@/features/settings/server/payout-gateway.service";
import { settleAffiliateRowsOnPayoutTx } from "@/features/settings/server/payout-affiliate-settlement.helper";
import { computeBalanceWithDb } from "@/features/settings/server/payout-balance.helper";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";

export async function GET() {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  const requests = await prisma.payoutRequest.findMany({
    include: {
      user: {
        select: {
          id: true,
          username: true,
          email: true,
          payoutProfile: { select: { bankName: true, iban: true, beneficiaryName: true } },
        },
      },
    },
    orderBy: { requestedAt: "desc" },
    take: 100,
  });

  const sarieEnabled =
    process.env.NODE_ENV !== "production" || process.env.ENABLE_SANDBOX_SARIE_WIRE === "true";

  return NextResponse.json({ success: true, requests, sarieEnabled });
}

export async function PATCH(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;

  const limited = await enforceRateLimitAsync(
    req,
    "admin_payouts",
    { maxAttempts: 20, windowMs: 60 * 1000 },
    guard.user.id
  );
  if (limited) return limited;

  try {
    const body = await req.json().catch(() => ({}));
    const { payoutId, action, transferReference, rejectionReason } = body;

    if (!payoutId || !["APPROVE", "TRANSFERRED", "REJECT", "SARIE_DISPATCH", "AUTO_PAYOUT"].includes(action)) {
      return NextResponse.json({ success: false, error: "بيانات طلب السحب غير صالحة" }, { status: 400 });
    }

    if (action === "SARIE_DISPATCH") {
      try {
        const result = await dispatchInstantSariePayout(payoutId);
        await prisma.financialAuditLog
          .create({
            data: {
              adminId: guard.user.id,
              action: "PAYOUT_SARIE_DISPATCH",
              entity: "PayoutRequest",
              entityId: payoutId,
              details: { txRef: result.sarieTxRef, amount: result.amount },
            },
          })
          .catch(() => {});
        return NextResponse.json({ success: true, payout: result });
      } catch (sarieErr) {
        const msg = sarieErr instanceof Error ? sarieErr.message : "فشل تنفيذ الصرف عبر سريع";
        return NextResponse.json({ success: false, error: msg }, { status: 400 });
      }
    }

    const existing = await prisma.payoutRequest.findUnique({
      where: { id: payoutId },
      include: { user: { include: { payoutProfile: true } } },
    });
    if (!existing) {
      return NextResponse.json({ success: false, error: "الطلب غير موجود" }, { status: 404 });
    }
    if (existing.status === "TRANSFERRED" || existing.status === "REJECTED" || existing.status === "PROCESSING") {
      return NextResponse.json({ success: false, error: "تم إغلاق هذا الطلب أو هو قيد المعالجة مسبقاً" }, { status: 409 });
    }

    if (
      action === "AUTO_PAYOUT" &&
      process.env.NODE_ENV === "production" &&
      process.env.ENABLE_SANDBOX_SARIE_WIRE !== "true"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "التحويل الآلي عبر بوابة سريع (SARIE) معطّل مؤقتاً في الإنتاج حتى تفعيل الربط البنكي المباشر؛ استخدم الاعتماد اليدوي.",
        },
        { status: 400 }
      );
    }

    if (
      action !== "REJECT" &&
      typeof prisma.digitalOrder?.findMany === "function" &&
      typeof prisma.payoutRequest?.findMany === "function" &&
      typeof prisma.appointmentBooking?.findMany === "function"
    ) {
      const liveBalance = await computeBalanceWithDb(prisma, existing.userId, existing.id);
      if (liveBalance.availableBalance + 0.01 < existing.amount) {
        return NextResponse.json(
          { success: false, error: "لم يعد رصيد صانع المحتوى المتاح يغطي مبلغ السحب بسبب استردادات لاحقة" },
          { status: 409 }
        );
      }
    }

    let automatedRef: string | null = null;
    let nextStatus = action === "APPROVE" ? "APPROVED" : action === "TRANSFERRED" ? "TRANSFERRED" : "REJECTED";
    let claimedForAuto = false;

    if (action === "AUTO_PAYOUT") {
      const claim = await prisma.payoutRequest.updateMany({
        where: { id: payoutId, status: { in: ["PENDING", "APPROVED"] } },
        data: { status: "PROCESSING" },
      });
      if (claim.count === 0) {
        return NextResponse.json({ success: false, error: "تم إغلاق هذا الطلب أو هو قيد المعالجة مسبقاً" }, { status: 409 });
      }
      claimedForAuto = true;
      try {
        const autoRes = await processAutomatedPayout(existing, {
          iban: existing.user?.payoutProfile?.iban,
          beneficiaryName: existing.user?.payoutProfile?.beneficiaryName,
          bankName: existing.user?.payoutProfile?.bankName,
        });
        if (!autoRes.success || autoRes.status === "FAILED") {
          await prisma.payoutRequest
            .updateMany({ where: { id: payoutId, status: "PROCESSING" }, data: { status: existing.status } })
            .catch(() => {});
          return NextResponse.json({ success: false, error: autoRes.error || "فشل التحويل التلقائي" }, { status: 400 });
        }
        nextStatus = autoRes.status;
        automatedRef = autoRes.externalPayoutRef || null;
      } catch (autoErr) {
        await prisma.payoutRequest
          .updateMany({ where: { id: payoutId, status: "PROCESSING" }, data: { status: existing.status } })
          .catch(() => {});
        throw autoErr;
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const row = await tx.payoutRequest.update({
        where: { id: payoutId, status: claimedForAuto ? "PROCESSING" : { in: ["PENDING", "APPROVED"] } },
        data: {
          status: nextStatus,
          processedAt: nextStatus !== "APPROVED" ? new Date() : existing.processedAt,
          transferReference: transferReference?.trim() || existing.transferReference,
          externalPayoutRef: automatedRef || existing.externalPayoutRef,
          rejectionReason: nextStatus === "REJECTED" ? rejectionReason?.trim() || "مرفوض إدارياً" : null,
        },
      });

      // Settle cleared platform commission logs and approved creator affiliate conversions FIFO
      if (nextStatus === "TRANSFERRED") {
        await settleAffiliateRowsOnPayoutTx(tx, {
          userId: existing.userId,
          amount: existing.amount,
          payoutRef: row.transferReference || row.externalPayoutRef,
        });
      }

      if (nextStatus === "REJECTED" && tx.creatorLedgerEntry?.create) {
        await tx.creatorLedgerEntry.create({
          data: {
            userId: existing.userId,
            type: "CREDIT",
            sourceType: "ADJUSTMENT",
            sourceId: existing.id,
            amount: existing.amount,
            currency: existing.currency,
            description: `إعادة رصيد طلب صرف مرفوض (${row.rejectionReason || "مرفوض إدارياً"})`,
            idempotencyKey: `payout_reject:${existing.id}`,
          },
        });
      }

      await tx.financialAuditLog.create({
        data: {
          adminId: guard.user.id,
          action: `PAYOUT_${nextStatus}`,
          entity: "PayoutRequest",
          entityId: payoutId,
          details: { amount: existing.amount, transferReference: row.transferReference },
        },
      });

      return row;
    });

    return NextResponse.json({ success: true, request: updated });
  } catch (error) {
    return safeApiErrorResponse(error, "فشل تحديث طلب الصرف", 500, "Admin payouts PATCH error");
  }
}
