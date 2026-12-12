import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { encryptSecret, maskSecret } from "@/shared/lib/crypto";
import { getActiveSubscription } from "@/features/settings/server";
import type { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";
import { assertSafeWebhookUrl, validateWebhookEndpointInput } from "../validators/webhooks.validator";
import { createWebhookSignature, resolveWebhookSigningSecret } from "./webhook-signer.service";
import { safePinnedWebhookPost } from "./ssrf-fetch.service";

function maskEndpointForClient<T extends { secretEncrypted: string }>(endpoint: T): T {
  const plain = resolveWebhookSigningSecret(endpoint.secretEncrypted);
  return { ...endpoint, secretEncrypted: maskSecret(plain) };
}

/** Returns masked creator webhook endpoint plus delivery statistics. */
export async function getCreatorWebhookSummary(userId: string) {
  const endpoint = await prisma.creatorWebhookEndpoint.findFirst({
    where: { creatorId: userId },
    include: { deliveries: { orderBy: { nextRetryAt: "desc" }, take: 5 } },
  });

  let stats = { totalDispatched: 0, deliveredCount: 0, failedCount: 0, successRate: 100 };
  if (endpoint) {
    const [totalDispatched, deliveredCount, failedCount] = await Promise.all([
      prisma.webhookOutbox.count({ where: { endpointId: endpoint.id } }),
      prisma.webhookOutbox.count({ where: { endpointId: endpoint.id, status: "DELIVERED" } }),
      prisma.webhookOutbox.count({ where: { endpointId: endpoint.id, status: "FAILED" } }),
    ]);
    stats = {
      totalDispatched,
      deliveredCount,
      failedCount,
      successRate: totalDispatched > 0 ? Math.round((deliveredCount / totalDispatched) * 100) : 100,
    };
  }

  return { data: endpoint ? maskEndpointForClient(endpoint) : null, stats };
}

/** Executes webhook delete, test ping, or upsert for an authenticated creator. */
export async function handleCreatorWebhookAction(params: {
  userId: string;
  body: Record<string, unknown>;
  t: ReturnType<typeof getSettingsApiCopy>;
}) {
  const { userId, body, t } = params;
  const { action, url, events } = body;

  if (action === "delete") {
    await prisma.creatorWebhookEndpoint.deleteMany({ where: { creatorId: userId } });
    return { status: 200, payload: { success: true, message: t.webhookDeletedOk } };
  }

  const sub = await getActiveSubscription(userId);
  if (!sub.quotas.allowOutgoingWebhooks) {
    return { status: 403, payload: { success: false, error: t.webhooksPlanReq } };
  }

  if (action === "ping") {
    const endpoint = await prisma.creatorWebhookEndpoint.findFirst({ where: { creatorId: userId } });
    if (!endpoint?.url) {
      return { status: 400, payload: { success: false, error: t.webhookUrlNotSet } };
    }
    const ssrfCheck = await assertSafeWebhookUrl(endpoint.url);
    if (!ssrfCheck.ok) {
      return { status: 400, payload: { success: false, error: ssrfCheck.error || t.webhookSsrfBlocked } };
    }
    const pingPayload = JSON.stringify({
      event: "test.ping",
      timestamp: new Date().toISOString(),
      message: t.webhookPingBody,
    });
    const signingSecret = resolveWebhookSigningSecret(endpoint.secretEncrypted);
    if (!signingSecret) {
      return { status: 500, payload: { success: false, error: t.webhookDecryptErr } };
    }
    const signature = createWebhookSignature(pingPayload, signingSecret);
    const startTime = Date.now();
    const pingResult = await safePinnedWebhookPost({
      url: endpoint.url,
      body: pingPayload,
      timeoutMs: 4000,
      headers: {
        "Content-Type": "application/json",
        "X-AnLinks-Signature": signature,
        "User-Agent": "AnLinks-Webhook-Delivery/2026",
      },
    });
    const responseCode = pingResult.status || 500;
    const status = pingResult.ok ? "DELIVERED" : "FAILED";
    const durationMs = Date.now() - startTime;

    await prisma.webhookOutbox.create({
      data: {
        endpointId: endpoint.id,
        event: "test.ping",
        payload: JSON.parse(pingPayload),
        status,
        responseCode,
        attempts: 1,
      },
    });

    const isDelivered = status === "DELIVERED";
    return {
      status: 200,
      payload: {
        success: isDelivered,
        data: { statusCode: responseCode, durationMs, status },
        ...(isDelivered ? { message: t.webhookPingOk(responseCode, durationMs) } : { error: t.webhookPingFail(responseCode) }),
      },
    };
  }

  const validation = validateWebhookEndpointInput({ url: String(url || ""), events: events as string[] });
  if (!validation.isValid) {
    return { status: 400, payload: { success: false, error: validation.error } };
  }
  const cleanUrl = String(url).trim();
  const ssrfCheck = await assertSafeWebhookUrl(cleanUrl);
  if (!ssrfCheck.ok) {
    return { status: 400, payload: { success: false, error: ssrfCheck.error || t.webhookUrlDisallowed } };
  }

  const existing = await prisma.creatorWebhookEndpoint.findFirst({ where: { creatorId: userId } });
  const isNewlyCreated = !existing;
  const rawSecret = existing
    ? resolveWebhookSigningSecret(existing.secretEncrypted)
    : `whsec_${crypto.randomBytes(24).toString("hex")}`;
  if (!rawSecret) {
    return { status: 500, payload: { success: false, error: t.webhookDecryptErr } };
  }
  const storedSecretEncrypted = encryptSecret(rawSecret);

  const saved = await prisma.creatorWebhookEndpoint.upsert({
    where: { id: existing?.id || "new" },
    create: { creatorId: userId, url: cleanUrl, secretEncrypted: storedSecretEncrypted, events: events as string[], isActive: true },
    update: { url: cleanUrl, secretEncrypted: storedSecretEncrypted, events: events as string[], isActive: true },
  });

  return {
    status: 200,
    payload: {
      success: true,
      data: isNewlyCreated ? { ...saved, secretEncrypted: rawSecret } : maskEndpointForClient(saved),
      message: t.webhookSavedOk,
    },
  };
}
