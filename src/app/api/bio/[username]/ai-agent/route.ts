import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { processBioAgentQuery } from "@/features/ai/server/ai-bio-agent.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAiCopilotCopy } from "@/shared/i18n/utils/ai-i18n-copy";

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ username: string }> }
) {
  const reqLocale = resolveApiLocale(req);
  const copy = getAiCopilotCopy(reqLocale);
  const rateLimit = await enforceRateLimitAsync(req, "bio-ai-agent", {
    maxAttempts: 25,
    windowMs: 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  try {
    const { username } = await params;
    const body = await req.json().catch(() => ({}));
    const message = typeof body.message === "string" ? body.message.trim() : "";
    const activeLocale = typeof body.locale === "string" ? resolveApiLocale(req, body.locale) : reqLocale;

    if (!message) {
      return NextResponse.json(
        { success: false, error: getAiCopilotCopy(activeLocale).agentEmptyMessage },
        { status: 400 }
      );
    }

    const response = await processBioAgentQuery({
      username,
      message,
      history: Array.isArray(body.history) ? body.history : undefined,
      locale: activeLocale,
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
      { success: false, error: copy.serverError },
      { status: 500 }
    );
  }
}
