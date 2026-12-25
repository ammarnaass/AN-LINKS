import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { normalizeSocialWebhookPlatform, processSocialWebhookEvent, verifyMetaWebhookSubscription } from "@/features/social-commerce/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

export async function GET(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const verification = verifyMetaWebhookSubscription(new URL(req.url).searchParams);
  if (verification) {
    if (verification.kind === "text") {
      return new Response(verification.text, { status: verification.status });
    }
    return NextResponse.json({ success: false, error: verification.error }, { status: verification.status });
  }

  const { platform: rawPlatform } = await params;
  const normalized = normalizeSocialWebhookPlatform(rawPlatform);
  if (!normalized) {
    return NextResponse.json({ success: false, error: "Unsupported platform" }, { status: 400 });
  }
  return NextResponse.json({ success: true, platform: normalized, active: true });
}

export async function POST(req: NextRequest, { params }: { params: Promise<{ platform: string }> }) {
  const limited = await enforceRateLimitAsync(req, "social_commerce_webhook", {
    maxAttempts: 60,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const t = getAuthApiCopy(resolveApiLocale(req));
  try {
    const { platform: rawPlatform } = await params;
    const rawBody = await req.text();
    const outcome = await processSocialWebhookEvent({ rawPlatform, rawBody, headers: req.headers, t });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    console.error("Social commerce webhook error:", error);
    return NextResponse.json({ success: false, error: t.webhookProcessErr }, { status: 500 });
  }
}
