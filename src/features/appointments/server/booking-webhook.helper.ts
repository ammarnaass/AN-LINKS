import { Prisma } from "@prisma/client";
import { WebhookEventType } from "@/features/webhooks";
import { getActiveSubscriptionWhere } from "@/shared/server";

export function escapeHtml(str?: string | null): string {
  if (!str) return "";
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/** Persists WebhookOutbox rows inside the caller's Prisma transaction for durability. */
export async function enqueueBookingWebhookTx(
  tx: Prisma.TransactionClient,
  creatorId: string,
  event: WebhookEventType,
  payload: Record<string, unknown>
) {
  if (!tx?.creatorWebhookEndpoint?.findMany || !tx?.webhookOutbox?.create) return;

  if (typeof tx.userSubscription?.findFirst === "function") {
    const activeSub = await tx.userSubscription.findFirst({
      where: { userId: creatorId, ...getActiveSubscriptionWhere() },
      include: { plan: { include: { quotas: true } } },
    });
    if (!activeSub?.plan?.quotas?.allowOutgoingWebhooks) return;
  }

  const endpoints = await tx.creatorWebhookEndpoint.findMany({
    where: { creatorId, isActive: true, events: { has: event } },
    select: { id: true },
  });
  if (!endpoints || endpoints.length === 0) return;

  await Promise.all(
    endpoints.map((ep: { id: string }) =>
      tx.webhookOutbox.create({
        data: {
          endpointId: ep.id,
          event,
          payload: payload as Prisma.InputJsonValue,
          status: "PENDING",
        },
      })
    )
  );
}
