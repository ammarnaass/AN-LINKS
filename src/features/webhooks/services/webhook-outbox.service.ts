import type { Prisma } from "@prisma/client";
import { prisma } from "@/shared/db";
import { EnqueueWebhookInput, WebhookDispatchResult } from "../types/webhooks.types";
import { createWebhookSignature, resolveWebhookSigningSecret } from "./webhook-signer.service";
import { safePinnedWebhookPost } from "./ssrf-fetch.service";
import { getActiveSubscriptionWhere } from "@/features/subscriptions/server/active-subscription.helper";

const RETRY_DELAYS_MS = [
  60 * 1000,
  5 * 60 * 1000,
  15 * 60 * 1000,
  60 * 60 * 1000,
];

export function calculateNextRetryDelayMs(attempts: number): number | null {
  if (attempts >= RETRY_DELAYS_MS.length) {
    return null;
  }
  return RETRY_DELAYS_MS[attempts];
}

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

type SingleDeliveryOutcome = "delivered" | "failed" | "skipped";

interface PendingOutboxItem {
  id: string;
  payload: unknown;
  attempts: number;
  endpoint: {
    url: string;
    secretEncrypted: string;
  };
}

async function markDeliveryFailure(
  item: PendingOutboxItem,
  now: Date,
  error: string,
  responseCode: number | null,
  permanent = false
): Promise<SingleDeliveryOutcome> {
  const nextDelay = permanent ? null : calculateNextRetryDelayMs(item.attempts);

  await prisma.webhookOutbox.update({
    where: { id: item.id },
    data: nextDelay !== null
      ? {
          status: "PENDING",
          lockedUntil: null,
          attempts: { increment: 1 },
          nextRetryAt: new Date(now.getTime() + nextDelay),
          responseCode,
          lastError: error || "DISPATCH_FAILED",
        }
      : {
          status: "FAILED",
          lockedUntil: null,
          attempts: { increment: 1 },
          responseCode,
          lastError: error || "MAX_RETRIES_EXCEEDED",
        },
  });
  return "failed";
}

async function processSingleDelivery(item: PendingOutboxItem, now: Date): Promise<SingleDeliveryOutcome> {
  const claim = await prisma.webhookOutbox.updateMany({
    where: { id: item.id, status: "PENDING" },
    data: { status: "PROCESSING", lockedUntil: new Date(Date.now() + 60_000) },
  });
  if (claim.count === 0) return "skipped";

  const payloadStr = JSON.stringify(item.payload);
  const signingSecret = resolveWebhookSigningSecret(item.endpoint.secretEncrypted);
  if (!signingSecret) {
    return markDeliveryFailure(item, now, "WEBHOOK_SECRET_DECRYPT_FAILED", null, true);
  }
  const signature = createWebhookSignature(payloadStr, signingSecret);

  const delivery = await safePinnedWebhookPost({
    url: item.endpoint.url,
    body: payloadStr,
    timeoutMs: 4000,
    headers: {
      "Content-Type": "application/json",
      "X-AnLinks-Signature": signature,
      "User-Agent": "ANLinks-Webhook/2026",
    },
  });

  if (delivery.ok) {
    await prisma.webhookOutbox.update({
      where: { id: item.id },
      data: {
        status: "DELIVERED",
        lockedUntil: null,
        responseCode: delivery.status,
        lastError: null,
      },
    });
    return "delivered";
  }

  const isSsrfBlocked = Boolean(delivery.error?.startsWith("BLOCKED_"));
  const responseCode = delivery.status > 0 ? delivery.status : null;
  return markDeliveryFailure(item, now, delivery.error || "DISPATCH_FAILED", responseCode, isSsrfBlocked);
}

export async function processPendingOutboxBatch(batchSize = 25): Promise<WebhookDispatchResult> {
  const now = new Date();
  const startedAt = Date.now();

  // Reclaim stale PROCESSING items orphaned by prior function crashes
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
