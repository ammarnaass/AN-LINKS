import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { processSubscriptionWebhookRequest } from "@/features/subscriptions/server";

interface RouteParams {
  params: Promise<{ gateway: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  try {
    const { gateway } = await params;
    const limited = await enforceRateLimitAsync(req, `psp_subscription_webhook:${gateway}`, {
      maxAttempts: 60,
      windowMs: 60 * 1000,
    });
    if (limited) return limited;

    const rawBody = await req.text();
    const outcome = await processSubscriptionWebhookRequest({
      gateway,
      rawBody,
      headers: req.headers,
      tamaraToken: req.nextUrl.searchParams.get("tamaraToken"),
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Webhook handler error:", error);
    return NextResponse.json({ success: false, error: "Failed to process webhook" }, { status: 500 });
  }
}
