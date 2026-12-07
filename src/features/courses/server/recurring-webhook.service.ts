import { prisma } from "@/shared/db";
import { getCreatorQuotaEntitlements } from "@/features/subscriptions/server";

export interface RecurringWebhookEvent {
  type: string;
  subscriptionId?: string;
  customerEmail?: string;
  productId?: string;
  customerId?: string;
  nextBillingDate?: string | Date;
  amount?: number;
  currency?: string;
  gatewayCode?: string;
  eventId?: string;
}

export interface RecurringWebhookResult {
  success: boolean;
  action?: "EXTENDED" | "EXPIRED" | "IGNORED";
  enrollmentId?: string;
  error?: string;
}

/**
 * Handles incoming recurring subscription webhooks (e.g. Stripe, HyperPay, Moyasar).
 * Extends membership access upon invoice payment, records DigitalOrder + CreatorLedgerEntry,
 * or revokes/expires on subscription deletion.
 */
export async function handleRecurringSubscriptionWebhook(
  event: RecurringWebhookEvent,
  dbClient: typeof prisma = prisma
): Promise<RecurringWebhookResult> {
  const { type, subscriptionId, customerEmail, productId, customerId, nextBillingDate } = event;
  const normalizedEmail = typeof customerEmail === "string" ? customerEmail.trim().toLowerCase() : "";
  const hasScopedEmail = Boolean(normalizedEmail && productId);

  if (!subscriptionId && !hasScopedEmail) {
    return {
      success: false,
      error: "Recurring webhook requires subscriptionId or scoped customerEmail + productId",
    };
  }

  const orConditions = [
    ...(subscriptionId ? [{ providerSubscriptionId: subscriptionId }] : []),
    ...(hasScopedEmail ? [{ buyerEmail: normalizedEmail, productId: productId! }] : []),
  ];

  const enrollment = await dbClient.courseEnrollment.findFirst({
    where: orConditions.length === 1 ? orConditions[0] : { OR: orConditions },
  });

  if (!enrollment) {
    return { success: false, error: "No matching course enrollment found" };
  }

  if (type === "invoice.paid" || type === "subscription.renewed") {
    const expiresAt = nextBillingDate
      ? new Date(nextBillingDate)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const product =
      typeof dbClient.digitalProduct?.findUnique === "function"
        ? await dbClient.digitalProduct.findUnique({
            where: { id: enrollment.productId },
            select: { id: true, creatorId: true, title: true, price: true, currency: true },
          })
        : null;

    const currency = (product?.currency || event.currency || "SAR").toUpperCase();
    if (
      event.currency &&
      product?.currency &&
      event.currency.trim().toUpperCase() !== product.currency.trim().toUpperCase()
    ) {
      return { success: false, error: "WEBHOOK_CURRENCY_MISMATCH" };
    }
    const grossAmount =
      typeof event.amount === "number" && Number.isFinite(event.amount) && event.amount >= 0
        ? event.amount
        : Math.max(0, Number(product?.price ?? 0));
    if (
      typeof event.amount === "number" &&
      product &&
      product.price > 0 &&
      grossAmount + 0.05 < product.price
    ) {
      return { success: false, error: "WEBHOOK_AMOUNT_UNDERPAID" };
    }

    const creatorId = product?.creatorId || (enrollment as { creatorId?: string }).creatorId;
    const commissionRate = creatorId
      ? (await getCreatorQuotaEntitlements(creatorId).catch(() => ({ storeCommissionRate: 10 }))).storeCommissionRate
      : 10;
    const netAmount =
      grossAmount > 0 ? Math.max(0, Math.round(grossAmount * (1 - commissionRate / 100) * 100) / 100) : 0;
    const periodKey = expiresAt.toISOString().slice(0, 10);
    const renewalRef = event.eventId?.trim()
      ? `rec_${event.eventId.trim()}`
      : `rec_${enrollment.id}_${periodKey}`;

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
            gatewayCode: event.gatewayCode || "stripe",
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

    const updated =
      typeof (dbClient as { $transaction?: unknown }).$transaction === "function"
        ? await dbClient.$transaction((tx) => runTx(tx as typeof prisma))
        : await runTx(dbClient);

    return {
      success: true,
      action: "EXTENDED",
      enrollmentId: updated.id,
    };
  }

  if (type === "customer.subscription.deleted" || type === "subscription.canceled") {
    const updated = await dbClient.courseEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: "EXPIRED",
      },
    });

    return {
      success: true,
      action: "EXPIRED",
      enrollmentId: updated.id,
    };
  }

  return {
    success: true,
    action: "IGNORED",
    enrollmentId: enrollment.id,
  };
}
