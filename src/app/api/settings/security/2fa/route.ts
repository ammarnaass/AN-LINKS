import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync, getClientIp } from "@/shared/lib/rate-limiter";
import { getTwoFactorStatus, handleTwoFactorAction } from "@/features/settings/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const status = await getTwoFactorStatus(auth.user.id);
    return NextResponse.json({ success: true, data: status });
  } catch (err: unknown) {
    return safeApiErrorResponse(err, t.twoFaFetchErr, 500, "2FA GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const limited = await enforceRateLimitAsync(
      req,
      "2fa_user",
      { maxAttempts: 10, windowMs: 15 * 60 * 1000 },
      auth.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }

    const outcome = await handleTwoFactorAction({
      userId: auth.user.id,
      sessionToken: auth.sessionToken ?? undefined,
      body: body as Record<string, unknown>,
      ip: getClientIp(req),
      ua: req.headers.get("user-agent") || undefined,
      t,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : t.twoFaErr;
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
