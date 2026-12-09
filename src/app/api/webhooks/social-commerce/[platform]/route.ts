import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { dispatchAutoDmEvent } from "@/features/social-commerce/server/social-autodm.service";
import { SocialPlatform } from "@/features/social-commerce/types/social-autodm.types";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAuthApiCopy } from "@/shared/i18n/utils/auth-api-i18n";

const ALLOWED_PLATFORMS = new Set<SocialPlatform>(["INSTAGRAM", "TIKTOK", "X"]);

function safeTimingEqual(a: string, b: string): boolean {
  const bufA = Buffer.from(a);
  const bufB = Buffer.from(b);
  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
}

function verifySocialWebhookSignature(rawBody: string, req: NextRequest): boolean {
  const metaSecret = process.env.META_APP_SECRET?.trim() || "";
  const sharedSecret = process.env.SOCIAL_WEBHOOK_SECRET?.trim() || "";
  const hubSig = req.headers.get("x-hub-signature-256")?.trim() || "";
  const headerSecret = req.headers.get("x-webhook-secret")?.trim() || "";

  if (!metaSecret && !sharedSecret) {
    return process.env.NODE_ENV === "test";
  }

  if (metaSecret && hubSig.startsWith("sha256=")) {
    const expected = "sha256=" + crypto.createHmac("sha256", metaSecret).update(rawBody).digest("hex");
    if (safeTimingEqual(hubSig.toLowerCase(), expected.toLowerCase())) {
      return true;
    }
  }

  if (sharedSecret && headerSecret && safeTimingEqual(headerSecret, sharedSecret)) {
    return true;
  }

  return false;
}

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  if (mode === "subscribe") {
    const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
    if (!verifyToken) {
      return NextResponse.json({ success: false, error: "Webhook verify token not configured" }, { status: 503 });
    }
    if (token && safeTimingEqual(token, verifyToken)) {
      return new Response(challenge || "ok", { status: 200 });
    }
    return NextResponse.json({ success: false, error: "Invalid verify token" }, { status: 403 });
  }

  const { platform } = await params;
  const normalized = platform.toUpperCase() as SocialPlatform;
  if (!ALLOWED_PLATFORMS.has(normalized)) {
    return NextResponse.json({ success: false, error: "Unsupported platform" }, { status: 400 });
  }
  return NextResponse.json({ success: true, platform: normalized, active: true });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  const limited = await enforceRateLimitAsync(req, "social_commerce_webhook", {
    maxAttempts: 60,
    windowMs: 60 * 1000,
  });
  if (limited) return limited;

  const t = getAuthApiCopy(resolveApiLocale(req));
  try {
    const { platform: rawPlatform } = await params;
    const platform = rawPlatform.toUpperCase() as SocialPlatform;
    if (!ALLOWED_PLATFORMS.has(platform)) {
      return NextResponse.json({ success: false, error: t.webhookUnsupportedPlatform }, { status: 400 });
    }

    const rawBody = await req.text();
    if (!verifySocialWebhookSignature(rawBody, req)) {
      return NextResponse.json({ success: false, error: t.webhookInvalidSig }, { status: 401 });
    }

    let body: {
      userId?: unknown;
      creatorUserId?: unknown;
      commentText?: unknown;
      commenterHandle?: unknown;
      entry?: Array<{ id?: unknown; changes?: Array<{ value?: { text?: unknown; message?: unknown; from?: { username?: unknown; id?: unknown } } }> }>;
    } = {};
    try {
      body = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ success: false, error: t.webhookInvalidJson }, { status: 400 });
    }

    let userId = body.userId;
    let commentText = body.commentText;
    let commenterHandle = body.commenterHandle;

    if (!commentText && Array.isArray(body?.entry)) {
      const change = body.entry[0]?.changes?.[0]?.value;
      commentText = change?.text || change?.message || "";
      commenterHandle = change?.from?.username || change?.from?.id || "unknown";
      userId = body.creatorUserId || body.entry[0]?.id;
    }

    if (
      typeof userId !== "string" ||
      !userId.trim() ||
      typeof commentText !== "string" ||
      !commentText.trim() ||
      typeof commenterHandle !== "string" ||
      !commenterHandle.trim()
    ) {
      return NextResponse.json(
        { success: false, error: t.webhookIncompleteEvent },
        { status: 400 }
      );
    }

    const baseUrl = (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://anlinks.dev").replace(/\/$/, "");
    const result = await dispatchAutoDmEvent({
      userId: userId.trim(),
      platform,
      commentText: commentText.slice(0, 1000),
      commenterHandle: commenterHandle.slice(0, 100),
      baseUrl,
    });

    return NextResponse.json({ success: true, result });
  } catch (error) {
    console.error("Social commerce webhook error:", error);
    return NextResponse.json({ success: false, error: t.webhookProcessErr }, { status: 500 });
  }
}
