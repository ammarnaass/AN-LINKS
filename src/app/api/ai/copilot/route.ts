import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { executeAiCopilotAction } from "@/features/ai/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAiCopilotCopy } from "@/shared/i18n/utils/ai-i18n-copy";

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const reqLocale = resolveApiLocale(req);
  const copy = getAiCopilotCopy(reqLocale);

  try {
    const limited = await enforceRateLimitAsync(req, "ai_copilot", { maxAttempts: 10, windowMs: 60 * 1000 });
    if (limited) return limited;

    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: copy.authRequired }, { status: 401 });
    }

    const body = await req.json().catch(() => ({ mode: "bio_suggest" }));
    const result = await executeAiCopilotAction({
      userId: session.user.id,
      userRole: session.user.role,
      reqLocale,
      body,
      resolveLocaleOverride: (rawLocale) => resolveApiLocale(req, rawLocale),
    });

    return NextResponse.json(result.body, { status: result.status });
  } catch (err: unknown) {
    return safeApiErrorResponse(err, copy.serverError, 500, "AI Copilot handler error");
  }
}
