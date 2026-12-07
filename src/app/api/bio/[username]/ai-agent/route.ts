import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { processBioAgentQuery } from "@/features/ai/server/ai-bio-agent.service";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const rateLimit = await enforceRateLimitAsync(req, "bio-ai-agent", {
    maxAttempts: 25,
    windowMs: 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  try {
    const { username } = await params;
    const body = await req.json().catch(() => ({}));
    const message = typeof body.message === "string" ? body.message.trim() : "";

    if (!message) {
      return NextResponse.json(
        { success: false, error: "نص الرسالة مطلوب" },
        { status: 400 }
      );
    }

    const response = await processBioAgentQuery({
      username,
      message,
      history: Array.isArray(body.history) ? body.history : undefined,
    });

    if (response.blocked) {
      return NextResponse.json(
        { success: false, error: response.reply, ...response },
        { status: 403 }
      );
    }

    return NextResponse.json({
      success: true,
      ...response,
    });
  } catch (error: unknown) {
    console.error("AI Bio Agent error:", error);
    return NextResponse.json(
      { success: false, error: "تعذر معالجة الطلب حالياً" },
      { status: 500 }
    );
  }
}
