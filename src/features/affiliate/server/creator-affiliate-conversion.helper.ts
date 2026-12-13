import { prisma } from "@/shared/db";
import { notifyNewAffiliateCommission } from "@/features/notifications/server";
import type { AffiliateConversionDTO } from "../types/creator-affiliate.types";
import { normalizeAffiliateCode, normalizeCommissionToSar } from "./creator-affiliate-currency.helper";

export { normalizeAffiliateCode, normalizeCommissionToSar } from "./creator-affiliate-currency.helper";
export { reverseAffiliateConversionsTx } from "./creator-affiliate-reversal.helper";

/** Validate referral eligibility and atomically record approved affiliate conversion + ledger credit/debit. */
export async function recordAffiliateConversionIfAttributed(params: {
  orderId?: string;
  bookingId?: string;
  creatorId: string;
  grossAmount: number;
  currency?: string;
  refCode?: string | null;
  buyerEmail?: string;
}): Promise<AffiliateConversionDTO | null> {
  if (!params.refCode) return null;
  const cleanCode = normalizeAffiliateCode(params.refCode);

  const link = await prisma.affiliateLink.findUnique({
    where: { affiliateCode: cleanCode },
    include: { program: true },
  });
  if (!link || !link.isActive || !link.program.isEnabled) return null;
  if (link.program.userId !== params.creatorId) return null;
  if (!link.program.allowSelfReferrals && link.affiliateUserId === params.creatorId) return null;

  if (!link.program.allowSelfReferrals && params.buyerEmail && typeof prisma.user?.findUnique === "function") {
    const affUser = await prisma.user.findUnique({
      where: { id: link.affiliateUserId },
      select: { email: true },
    });
    if (affUser?.email && affUser.email.trim().toLowerCase() === params.buyerEmail.trim().toLowerCase()) {
      return null;
    }
  }

  const sourceRef = params.orderId || params.bookingId || link.id;
  const rawRate = link.customRate ?? link.program.defaultCommissionRate;
  const commissionRate = Math.max(0, Math.min(90, Number(rawRate) || 0));
  const commissionAmount = Math.round((params.grossAmount * (commissionRate / 100)) * 100) / 100;
  const currency = (params.currency || "SAR").toUpperCase();
  const commissionAmountSar = await normalizeCommissionToSar(commissionAmount, currency);

  try {
    const [conversion] = await prisma.$transaction([
      prisma.affiliateConversion.create({
        data: {
          linkId: link.id,
          orderId: params.orderId || null,
          bookingId: params.bookingId || null,
          grossAmount: params.grossAmount,
          commissionRate,
          commissionAmount,
          currency,
          status: "APPROVED",
        },
      }),
      prisma.affiliateLink.update({
        where: { id: link.id },
        data: { conversionsCount: { increment: 1 }, totalEarnedSar: { increment: commissionAmountSar } },
      }),
      prisma.creatorLedgerEntry.create({
        data: {
          userId: link.affiliateUserId,
          type: "CREDIT",
          sourceType: "CREATOR_AFFILIATE_CREDIT",
          sourceId: sourceRef,
          amount: commissionAmount,
          currency,
          description: `عمولة تسويق بالعمولة (كود ${link.affiliateCode})`,
          idempotencyKey: `aff_comm_${link.id}_${sourceRef}`,
        },
      }),
      prisma.creatorLedgerEntry.create({
        data: {
          userId: params.creatorId,
          type: "DEBIT",
          sourceType: "AFFILIATE_COMMISSION_DEDUCTION",
          sourceId: sourceRef,
          amount: commissionAmount,
          currency,
          description: `استقطاع عمولة مسوق بالعمولة (كود ${link.affiliateCode})`,
          idempotencyKey: `aff_debit_${link.id}_${sourceRef}`,
        },
      }),
    ]);

    await notifyNewAffiliateCommission(link.affiliateUserId, {
      amount: commissionAmountSar,
      linkCode: link.affiliateCode,
    }).catch(() => {});

    return {
      ...conversion,
      createdAt: conversion.createdAt.toISOString(),
      status: conversion.status as AffiliateConversionDTO["status"],
    };
  } catch {
    return null;
  }
}
