import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { assertSafeWebhookUrl, validateWebhookEndpointInput } from "@/features/webhooks/validators/webhooks.validator";
import { createWebhookSignature, resolveWebhookSigningSecret } from "@/features/webhooks/services/webhook-signer.service";
import { encryptSecret, maskSecret } from "@/shared/lib/crypto";
import { getActiveSubscription } from "@/features/settings/server/subscription.service";
import { safePinnedWebhookPost } from "@/features/webhooks/services/ssrf-fetch.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";
import crypto from "crypto";

function maskEndpointForClient<T extends { secretEncrypted: string }>(endpoint: T): T {
  const plain = resolveWebhookSigningSecret(endpoint.secretEncrypted);
  return { ...endpoint, secretEncrypted: maskSecret(plain) };
}

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const endpoint = await prisma.creatorWebhookEndpoint.findFirst({
      where: { creatorId: session.user.id },
      include: {
        deliveries: {
          orderBy: { nextRetryAt: "desc" },
          take: 5,
        },
      },
    });

    let stats = {
      totalDispatched: 0,
      deliveredCount: 0,
      failedCount: 0,
      successRate: 100,
    };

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

    return NextResponse.json({
      success: true,
      data: endpoint ? maskEndpointForClient(endpoint) : null,
      stats,
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.webhooksFetchErr, 500, "Settings webhooks GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "settings_webhooks",
      { maxAttempts: 20, windowMs: 60 * 1000 },
      session.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => ({}));
    const { action, url, events } = body;

    if (action === "delete") {
      await prisma.creatorWebhookEndpoint.deleteMany({
        where: { creatorId: session.user.id },
      });
      return NextResponse.json({ success: true, message: t.webhookDeletedOk });
    }

    const sub = await getActiveSubscription(session.user.id);
    if (!sub.quotas.allowOutgoingWebhooks) {
      return NextResponse.json(
        { success: false, error: t.webhooksPlanReq },
        { status: 403 }
      );
    }

    if (action === "ping") {
      const endpoint = await prisma.creatorWebhookEndpoint.findFirst({
        where: { creatorId: session.user.id },
      });
      if (!endpoint || !endpoint.url) {
        return NextResponse.json(
          { success: false, error: t.webhookUrlNotSet },
          { status: 400 }
        );
      }

      const ssrfCheck = await assertSafeWebhookUrl(endpoint.url);
      if (!ssrfCheck.ok) {
        return NextResponse.json(
          { success: false, error: ssrfCheck.error || t.webhookSsrfBlocked },
          { status: 400 }
        );
      }

      const pingPayload = JSON.stringify({
        event: "test.ping",
        timestamp: new Date().toISOString(),
        message: t.webhookPingBody,
      });

      const signingSecret = resolveWebhookSigningSecret(endpoint.secretEncrypted);
      if (!signingSecret) {
        return NextResponse.json(
          { success: false, error: t.webhookDecryptErr },
          { status: 500 }
        );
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

      // Record test delivery in outbox log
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
      return NextResponse.json({
        success: isDelivered,
        data: {
          statusCode: responseCode,
          durationMs,
          status,
        },
        ...(isDelivered
          ? { message: t.webhookPingOk(responseCode, durationMs) }
          : { error: t.webhookPingFail(responseCode) }),
      });
    }

    // Default action: save / update
    const validation = validateWebhookEndpointInput({ url, events });
    if (!validation.isValid) {
      return NextResponse.json(
        { success: false, error: validation.error },
        { status: 400 }
      );
    }

    const ssrfCheck = await assertSafeWebhookUrl(url.trim());
    if (!ssrfCheck.ok) {
      return NextResponse.json(
        { success: false, error: ssrfCheck.error || t.webhookUrlDisallowed },
        { status: 400 }
      );
    }

    const existing = await prisma.creatorWebhookEndpoint.findFirst({
      where: { creatorId: session.user.id },
    });

    const isNewlyCreated = !existing;
    const rawSecret = existing
      ? resolveWebhookSigningSecret(existing.secretEncrypted)
      : `whsec_${crypto.randomBytes(24).toString("hex")}`;
    if (!rawSecret) {
      return NextResponse.json(
        { success: false, error: t.webhookDecryptErr },
        { status: 500 }
      );
    }
    const storedSecretEncrypted = encryptSecret(rawSecret);

    const saved = await prisma.creatorWebhookEndpoint.upsert({
      where: { id: existing?.id || "new" },
      create: {
        creatorId: session.user.id,
        url: url.trim(),
        secretEncrypted: storedSecretEncrypted,
        events,
        isActive: true,
      },
      update: {
        url: url.trim(),
        secretEncrypted: storedSecretEncrypted,
        events,
        isActive: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: isNewlyCreated ? { ...saved, secretEncrypted: rawSecret } : maskEndpointForClient(saved),
      message: t.webhookSavedOk,
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.webhookSaveErr, 500, "Settings webhooks POST error");
  }
}
