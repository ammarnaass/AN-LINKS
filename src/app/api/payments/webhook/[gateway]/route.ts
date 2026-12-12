import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/shared/db";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { executeCommerceWebhookEvent } from "@/features/orders/server";
import { verifyGatewayWebhookAuth, type PspWebhookPayload } from "@/features/payments/server";

interface RouteParams {
  params: Promise<{ gateway: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { gateway } = await params;
    const limited = await enforceRateLimitAsync(req, `psp_payment_webhook:${gateway}`, {
      maxAttempts: 60,
      windowMs: 60 * 1000,
    });
    if (limited) return limited;

    const rawBody = await req.text();
    let payload: PspWebhookPayload = {};
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, error: "Invalid JSON payload" }, { status: 400 });
    }

    const pg = await prisma.paymentGateway.findUnique({ where: { code: gateway } });
    if (process.env.NODE_ENV !== "test" && !pg?.webhookSecret) {
      return NextResponse.json({ success: false, error: "Gateway webhook secret not configured" }, { status: 401 });
    }

    if (pg?.webhookSecret) {
      const ok = verifyGatewayWebhookAuth({
        gatewayCode: gateway,
        webhookSecret: pg.webhookSecret,
        rawBody,
        payload,
        headers: req.headers,
        queryToken: req.nextUrl.searchParams.get("tamaraToken"),
      });
      if (!ok) {
        return NextResponse.json({ success: false, error: "Invalid webhook signature" }, { status: 401 });
      }
    }

    const result = await executeCommerceWebhookEvent({
      gateway,
      secretKeyEncrypted: pg?.secretKeyEncrypted,
      payload,
    });
    return NextResponse.json(result.body, { status: result.status });
  } catch (error) {
    console.error("Unified commerce webhook error:", error);
    return NextResponse.json({ success: false, error: "Failed to process payment webhook" }, { status: 500 });
  }
}
