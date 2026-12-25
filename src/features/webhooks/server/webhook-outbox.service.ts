import type { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { EnqueueWebhookInput, WebhookDispatchResult } from "../types/webhooks.types";
import { getActiveSubscriptionWhere } from "@/shared/server";
import {
  calculateNextRetryDelayMs,
  processSingleDelivery,
} from "./webhook-outbox-delivery.helper";

export { calculateNextRetryDelayMs };

export async function enqueueWebhookEvent(input: EnqueueWebhookInput) {
  if (typeof prisma.userSubscription?.findFirst === "function") {
    const activeSub = await prisma.userSubscription.findFirst({
      where: { userId: input.creatorId, ...getActiveSubscriptionWhere() },
      include: { plan: { include: { quotas: true } } },
    });
    if (!activeSub?.plan?.quotas?.allowOutgoingWebhooks) {
      return [];
    }
  }

  const endpoints = await prisma.creatorWebhookEndpoint.findMany({
    where: {
      creatorId: input.creatorId,
      isActive: true,
      events: { has: input.event },
    },
  });

  if (endpoints.length === 0) return [];

  const created = await Promise.all(
    endpoints.map((ep) =>
      prisma.webhookOutbox.create({
        data: {
          endpointId: ep.id,
          event: input.event,
          payload: input.payload as Prisma.InputJsonValue,
          status: "PENDING",
        },
      })
    )
  );

  if (created.length > 0) {
    await flushCreatorOutboxBestEffort().catch(() => {});
  }

  return created;
}

export async function flushCreatorOutboxBestEffort(): Promise<void> {
  if (typeof prisma.webhookOutbox?.findMany !== "function") return;
  await processPendingOutboxBatch(5);
}

export async function processPendingOutboxBatch(batchSize = 25): Promise<WebhookDispatchResult> {
  const now = new Date();
  const startedAt = Date.now();

  await prisma.webhookOutbox.updateMany({
    where: {
      status: "PROCESSING",
      OR: [{ lockedUntil: { lt: now } }, { lockedUntil: null, updatedAt: { lt: new Date(now.getTime() - 120_000) } }],
    },
    data: { status: "PENDING", lockedUntil: null },
  });

  const pending = await prisma.webhookOutbox.findMany({
    where: { status: "PENDING", nextRetryAt: { lte: now } },
    include: { endpoint: true },
    orderBy: { nextRetryAt: "asc" },
    take: batchSize,
  });

  let successCount = 0;
  let failedCount = 0;

  for (let i = 0; i < pending.length; i += 5) {
    if (Date.now() - startedAt > 7500) break;
    const chunk = pending.slice(i, i + 5);
    const results = await Promise.allSettled(chunk.map((item) => processSingleDelivery(item, now)));
    for (const r of results) {
      if (r.status === "fulfilled") {
        if (r.value === "delivered") successCount++;
        else if (r.value === "failed") failedCount++;
      } else {
        failedCount++;
      }
    }
  }

  return { dispatchedCount: successCount + failedCount, successCount, failedCount };
}
