import { prisma } from "@/shared/db";
import { createWebhookSignature, resolveWebhookSigningSecret } from "./webhook-signer.service";
import { safePinnedWebhookPost } from "./ssrf-fetch.service";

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

export type SingleDeliveryOutcome = "delivered" | "failed" | "skipped";

export interface PendingOutboxItem {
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

export async function processSingleDelivery(item: PendingOutboxItem, now: Date): Promise<SingleDeliveryOutcome> {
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
