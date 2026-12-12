import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { processSubscriptionWebhookEvent } from "@/features/subscriptions/server";
import { verifyGatewayWebhookAuth } from "@/features/payments/server";

interface RouteParams {
  params: Promise<{ gateway: string }>;
}

const AUTH_PROOF_HEADERS = [
  "stripe-signature",
  "x-signature",
  "x-webhook-secret",
  "x-moyasar-signature",
  "x-tap-signature",
  "x-tabby-signature",
  "x-webhook-signature",
  "hashstring",
  "signature",
  "authorization",
] as const;

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { gateway } = await params;
    const limited = await enforceRateLimitAsync(req, `psp_subscription_webhook:${gateway}`, {
      maxAttempts: 60,
      windowMs: 60 * 1000,
    });
    if (limited) return limited;

    const rawBody = await req.text();
    let payload: Record<string, unknown> = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON payload" }, { status: 400 });
    }

    const paymentGateway = await prisma.paymentGateway.findUnique({ where: { code: gateway } });
    if (process.env.NODE_ENV !== "test" && !paymentGateway?.webhookSecret) {
      return NextResponse.json({ success: false, error: "Gateway webhook secret not configured" }, { status: 401 });
    }

    if (paymentGateway?.webhookSecret) {
      const hasAnyAuthProof = Boolean(
        AUTH_PROOF_HEADERS.some((h) => req.headers.get(h)) ||
          req.nextUrl.searchParams.get("tamaraToken") ||
          typeof payload?.secret_token === "string"
      );
      if (!hasAnyAuthProof) {
        return NextResponse.json({ success: false, error: "Missing webhook signature or token" }, { status: 401 });
      }

      const ok = verifyGatewayWebhookAuth({
        gatewayCode: gateway,
        webhookSecret: paymentGateway.webhookSecret,
        rawBody,
        payload,
        headers: req.headers,
        queryToken: req.nextUrl.searchParams.get("tamaraToken"),
      });
      if (!ok) {
        return NextResponse.json({ success: false, error: "Invalid signature: verification failed" }, { status: 401 });
      }
    }

    const result = await processSubscriptionWebhookEvent({
      gateway,
      secretKeyEncrypted: paymentGateway?.secretKeyEncrypted,
      payload,
    });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("Webhook handler error:", error);
    return NextResponse.json({ success: false, error: "Failed to process webhook" }, { status: 500 });
  }
}
