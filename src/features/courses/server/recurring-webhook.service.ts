import { prisma } from "@/shared/db";

export interface RecurringWebhookEvent {
  type: string;
  subscriptionId?: string;
  customerEmail?: string;
  customerId?: string;
  nextBillingDate?: string | Date;
  amount?: number;
  currency?: string;
}

export interface RecurringWebhookResult {
  success: boolean;
  action?: "EXTENDED" | "EXPIRED" | "IGNORED";
  enrollmentId?: string;
  error?: string;
}

/**
 * Handles incoming recurring subscription webhooks (e.g. Stripe, HyperPay, Moyasar).
 * Extends membership access upon invoice payment or revokes/expires on subscription deletion.
 */
export async function handleRecurringSubscriptionWebhook(
  event: RecurringWebhookEvent,
  dbClient: typeof prisma = prisma
): Promise<RecurringWebhookResult> {
  const { type, subscriptionId, customerEmail, customerId, nextBillingDate } = event;

  if (!subscriptionId && !customerEmail) {
    return { success: false, error: "Neither subscriptionId nor customerEmail provided" };
  }

  // Find target enrollment by providerSubscriptionId or customer email
  const enrollment = await dbClient.courseEnrollment.findFirst({
    where: {
      OR: [
        ...(subscriptionId ? [{ providerSubscriptionId: subscriptionId }] : []),
        ...(customerEmail ? [{ buyerEmail: customerEmail }] : []),
      ],
    },
  });

  if (!enrollment) {
    return { success: false, error: "No matching course enrollment found" };
  }

  if (type === "invoice.paid" || type === "subscription.renewed") {
    const expiresAt = nextBillingDate
      ? new Date(nextBillingDate)
      : new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);

    const updated = await dbClient.courseEnrollment.update({
      where: { id: enrollment.id },
      data: {
        status: "ACTIVE",
        autoRenew: true,
        expiresAt,
        ...(subscriptionId ? { providerSubscriptionId: subscriptionId } : {}),
        ...(customerId ? { providerCustomerId: customerId } : {}),
      },
    });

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
