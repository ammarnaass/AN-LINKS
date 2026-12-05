import type { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { notifyNewAffiliateCommission } from "@/features/notifications/server/web-push.service";
import { FALLBACK_RATES_TO_USD } from "@/features/subscriptions/services/live-exchange-rates.service";
import { AffiliateConversionDTO } from "../types/creator-affiliate.types";

export function normalizeAffiliateCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
}

/**
 * Converts a commission amount from its order/booking currency to SAR
 * using DB `CurrencyConfig.exchangeRateToUSD` with deterministic fallback rates.
 */
export async function normalizeCommissionToSar(
  commissionAmount: number,
  currency: string
): Promise<number> {
  const code = (currency || "SAR").toUpperCase();
  const rounded = Math.round(commissionAmount * 100) / 100;
  if (code === "SAR" || rounded === 0) {
    return rounded;
  }

  let sourceRateToUsd: number | undefined;
  let sarRateToUsd: number | undefined;

  try {
    if (typeof prisma.currencyConfig?.findMany === "function") {
      const rows = await prisma.currencyConfig.findMany({
        where: { code: { in: [code, "SAR"] } },
        select: { code: true, exchangeRateToUSD: true },
      });
      if (Array.isArray(rows)) {
        sourceRateToUsd = rows.find((r) => r.code.toUpperCase() === code)?.exchangeRateToUSD;
        sarRateToUsd = rows.find((r) => r.code.toUpperCase() === "SAR")?.exchangeRateToUSD;
      }
    } else if (typeof prisma.currencyConfig?.findUnique === "function") {
      const [srcRow, sarRow] = await Promise.all([
        prisma.currencyConfig.findUnique({ where: { code }, select: { exchangeRateToUSD: true } }),
        prisma.currencyConfig.findUnique({ where: { code: "SAR" }, select: { exchangeRateToUSD: true } }),
      ]);
      sourceRateToUsd = srcRow?.exchangeRateToUSD;
      sarRateToUsd = sarRow?.exchangeRateToUSD;
    }
  } catch {
    // Graceful fallback to baseline exchange rates
  }

  const resolvedSarRate =
    sarRateToUsd && sarRateToUsd > 0 ? sarRateToUsd : FALLBACK_RATES_TO_USD.SAR;
  const resolvedSourceRate =
    sourceRateToUsd && sourceRateToUsd > 0 ? sourceRateToUsd : FALLBACK_RATES_TO_USD[code];

  if (!resolvedSourceRate || resolvedSourceRate <= 0) {
    return rounded;
  }

  return Math.round(((commissionAmount / resolvedSourceRate) * resolvedSarRate) * 100) / 100;
}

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

  if (!link.program.allowSelfReferrals && link.affiliateUserId === params.creatorId) {
    return null;
  }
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
        data: {
          conversionsCount: { increment: 1 },
          totalEarnedSar: { increment: commissionAmountSar },
        },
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

/** Reverses attributed AffiliateConversion rows, AffiliateLink counters, and ledger entries on order/booking refund. */
export async function reverseAffiliateConversionsTx(
  tx: Prisma.TransactionClient,
  params: {
    creatorId: string;
    orderIds?: string[];
    bookingId?: string;
  }
): Promise<void> {
  if (typeof tx.affiliateConversion?.findMany !== "function") return;
  const whereClause = params.bookingId
    ? { bookingId: params.bookingId, status: { not: "REJECTED" } }
    : params.orderIds && params.orderIds.length > 0
    ? { orderId: { in: params.orderIds }, status: { not: "REJECTED" } }
    : null;
  if (!whereClause) return;

  const targetRef = params.bookingId || params.orderIds?.[0] || "";
  const label = params.bookingId ? "لحجز مسترجع" : "لطلب مسترجع";
  const conversions = await tx.affiliateConversion.findMany({
    where: whereClause,
    include: { link: { select: { id: true, affiliateUserId: true, affiliateCode: true } } },
  });

  for (const conv of Array.isArray(conversions) ? conversions : []) {
    if (typeof tx.affiliateConversion.updateMany === "function") {
      const rev = await tx.affiliateConversion.updateMany({
        where: { id: conv.id, status: { not: "REJECTED" } },
        data: { status: "REJECTED" },
      });
      if (rev?.count === 0) continue;
    }
    const convExt = conv as typeof conv & {
      link?: { id: string; affiliateUserId: string; affiliateCode: string } | null;
    };
    if (convExt.link?.id && typeof tx.affiliateLink?.updateMany === "function") {
      const sarAmt = await normalizeCommissionToSar(conv.commissionAmount, conv.currency || "SAR");
      await tx.affiliateLink.updateMany({
        where: { id: convExt.link.id, conversionsCount: { gt: 0 } },
        data: { conversionsCount: { decrement: 1 } },
      });
      if (sarAmt > 0) {
        await tx.affiliateLink.updateMany({
          where: { id: convExt.link.id, totalEarnedSar: { gte: sarAmt } },
          data: { totalEarnedSar: { decrement: sarAmt } },
        });
      }
    }
    if (typeof tx.creatorLedgerEntry?.upsert === "function" && conv.commissionAmount > 0) {
      if (convExt.link?.affiliateUserId) {
        await tx.creatorLedgerEntry.upsert({
          where: { idempotencyKey: `refund:aff_credit:${conv.id}` },
          update: {},
          create: {
            userId: convExt.link.affiliateUserId,
            type: "DEBIT",
            sourceType: "REFUND",
            sourceId: conv.id,
            amount: conv.commissionAmount,
            currency: conv.currency || "SAR",
            description: `عكس عمولة تسويق بالعمولة ${label} (${convExt.link.affiliateCode})`,
            idempotencyKey: `refund:aff_credit:${conv.id}`,
          },
        });
      }
      await tx.creatorLedgerEntry.upsert({
        where: { idempotencyKey: `refund:aff_deduction:${conv.id}` },
        update: {},
        create: {
          userId: params.creatorId,
          type: "CREDIT",
          sourceType: "ADJUSTMENT",
          sourceId: conv.id,
          amount: conv.commissionAmount,
          currency: conv.currency || "SAR",
          description: `إعادة استقطاع عمولة مسوق ${label} (${targetRef})`,
          idempotencyKey: `refund:aff_deduction:${conv.id}`,
        },
      });
    }
  }
}
