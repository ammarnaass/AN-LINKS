import type { Prisma } from "@prisma/client";
import { normalizeCommissionToSar } from "./creator-affiliate-currency.helper";

/** Reverses attributed AffiliateConversion rows, AffiliateLink counters, and ledger entries on order/booking refund. */
export async function reverseAffiliateConversionsTx(
  tx: Prisma.TransactionClient,
  params: { creatorId: string; orderIds?: string[]; bookingId?: string }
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

    const convExt = conv as typeof conv & { link?: { id: string; affiliateUserId: string; affiliateCode: string } | null };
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
