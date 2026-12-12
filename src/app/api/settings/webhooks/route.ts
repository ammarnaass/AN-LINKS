import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { getCreatorWebhookSummary, handleCreatorWebhookAction } from "@/features/webhooks/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const summary = await getCreatorWebhookSummary(session.user.id);
    return NextResponse.json({ success: true, ...summary });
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

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const result = await handleCreatorWebhookAction({ userId: session.user.id, body, t });
    return NextResponse.json(result.payload, { status: result.status });
  } catch (error) {
    return safeApiErrorResponse(error, t.webhookSaveErr, 500, "Settings webhooks POST error");
  }
}
