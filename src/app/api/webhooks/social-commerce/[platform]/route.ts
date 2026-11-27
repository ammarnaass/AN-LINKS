import { NextRequest, NextResponse } from "next/server";
import { dispatchAutoDmEvent } from "@/features/social-commerce/server/social-autodm.service";
import { SocialPlatform } from "@/features/social-commerce/types/social-autodm.types";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const verifyToken = process.env.META_WEBHOOK_VERIFY_TOKEN || "anlinks_verify_social";
  if (mode === "subscribe" && token === verifyToken) {
    return new Response(challenge || "ok", { status: 200 });
  }

  const { platform } = await params;
  return NextResponse.json({ success: true, platform: platform.toUpperCase(), active: true });
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ platform: string }> }
) {
  try {
    const { platform: rawPlatform } = await params;
    const platform = rawPlatform.toUpperCase() as SocialPlatform;
    const body = await req.json().catch(() => ({}));

    // Standardized payload: { userId, commentText, commenterHandle }
    // Or Meta webhook payload: { entry: [...] }
    let userId = body.userId;
    let commentText = body.commentText;
    let commenterHandle = body.commenterHandle;

    if (!commentText && Array.isArray(body?.entry)) {
      const change = body.entry[0]?.changes?.[0]?.value;
      commentText = change?.text || change?.message || "";
      commenterHandle = change?.from?.username || change?.from?.id || "unknown";
      userId = body.creatorUserId || body.entry[0]?.id;
    }

    if (!userId || !commentText || !commenterHandle) {
      return NextResponse.json(
        { success: false, error: "بيانات الحدث أو التعليق غير مكتملة" },
        { status: 400 }
      );
    }

    const baseUrl = process.env.NEXTAUTH_URL || req.nextUrl.origin || "https://anlinks.dev";
    const result = await dispatchAutoDmEvent({
      userId,
      platform,
      commentText,
      commenterHandle,
      baseUrl,
    });

    return NextResponse.json({ success: true, result });
  } catch (error: any) {
    console.error("Social commerce webhook error:", error);
    return NextResponse.json(
      { success: false, error: error?.message || "فشل معالجة الويب هوك" },
      { status: 500 }
    );
  }
}
