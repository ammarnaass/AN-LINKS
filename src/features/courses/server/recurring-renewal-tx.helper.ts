import { prisma } from "@/shared/db";
import { getCreatorQuotaEntitlements } from "@/shared/server";

/** Runs transactional renewal update, idempotent DigitalOrder creation, and CreatorLedgerEntry credit. */
export async function executeCourseRenewalTx(params: {
  dbClient: typeof prisma;
  enrollment: { id: string; productId: string; buyerEmail?: string | null; creatorId?: string };
  product: { id: string; creatorId: string; title: string; price: number; currency: string } | null;
  normalizedEmail: string;
  subscriptionId?: string;
  customerId?: string;
  expiresAt: Date;
  grossAmount: number;
  currency: string;
  gatewayCode?: string;
  eventId?: string;
}) {
  const { dbClient, enrollment, product, normalizedEmail, subscriptionId, customerId, expiresAt, grossAmount, currency } = params;
  const creatorId = product?.creatorId || enrollment.creatorId;
  const commissionRate = creatorId
    ? (await getCreatorQuotaEntitlements(creatorId).catch(() => ({ storeCommissionRate: 10 }))).storeCommissionRate
    : 10;
  const netAmount =
    grossAmount > 0 ? Math.max(0, Math.round(grossAmount * (1 - commissionRate / 100) * 100) / 100) : 0;
  const periodKey = expiresAt.toISOString().slice(0, 10);
  const renewalRef = params.eventId?.trim() ? `rec_${params.eventId.trim()}` : `rec_${enrollment.id}_${periodKey}`;

  const runTx = async (tx: typeof prisma) => {
    const updated = await tx.courseEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: "ACTIVE",
        autoRenew: true,
        expiresAt,
        ...(subscriptionId ? { providerSubscriptionId: subscriptionId } : {}),
        ...(customerId ? { providerCustomerId: customerId } : {}),
      },
    });

    const alreadyRecorded =
      typeof tx.digitalOrder?.findFirst === "function"
        ? await tx.digitalOrder.findFirst({ where: { clientReferenceId: renewalRef }, select: { id: true } })
        : null;

    if (!alreadyRecorded && typeof tx.digitalOrder?.create === "function" && grossAmount > 0 && creatorId) {
      const order = await tx.digitalOrder.create({
        data: {
          productId: enrollment.productId,
          creatorId,
          buyerEmail: enrollment.buyerEmail || normalizedEmail,
          amount: grossAmount,
          currency,
          status: "PAID",
          gatewayCode: params.gatewayCode || "stripe",
          gatewayTxId: renewalRef,
          clientReferenceId: renewalRef,
          isSandbox: false,
          platformCommissionRate: commissionRate,
          gatewayFeeAmount: 0,
          creatorNetAmount: netAmount,
        },
      });

      if (typeof tx.creatorLedgerEntry?.upsert === "function" && netAmount > 0) {
        await tx.creatorLedgerEntry.upsert({
          where: { idempotencyKey: `recurring_order:${renewalRef}` },
          update: {},
          create: {
            userId: creatorId,
            type: "CREDIT",
            sourceType: "DIGITAL_ORDER",
            sourceId: order.id,
            amount: netAmount,
            currency,
            description: `تجديد اشتراك دورة/عضوية: ${product?.title || enrollment.productId}`,
            idempotencyKey: `recurring_order:${renewalRef}`,
          },
        });
      }
    }

    return updated;
  };

  return typeof (dbClient as { $transaction?: unknown }).$transaction === "function"
    ? dbClient.$transaction((tx) => runTx(tx as typeof prisma))
    : runTx(dbClient);
}
