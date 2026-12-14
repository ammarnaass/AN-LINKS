import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { changePassword } from "@/features/settings/server";
import { enforceRateLimitAsync, getClientIp } from "@/shared/lib/rate-limiter";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { safeCaughtErrorResponse } from "@/shared/lib/safe-api-error";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const limited = await enforceRateLimitAsync(req, "settings_password_change", {
    maxAttempts: 10,
    windowMs: 15 * 60 * 1000,
  });
  if (limited) return limited;

  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const userLimited = await enforceRateLimitAsync(
      req,
      "settings_password_change_user",
      { maxAttempts: 10, windowMs: 15 * 60 * 1000 },
      auth.user.id
    );
    if (userLimited) return userLimited;

    const body = await req.json().catch(() => ({}));
    const { currentPassword, newPassword, confirmPassword } = body;
    const ip = getClientIp(req);
    const ua = req.headers.get("user-agent") || undefined;

    const result = await changePassword(
      auth.user.id,
      currentPassword,
      newPassword,
      confirmPassword,
      ip,
      ua,
      auth.sessionToken ?? undefined
    );

    return NextResponse.json(result);
  } catch (err: unknown) {
    return safeCaughtErrorResponse(err, t.passwordErr, 400, "Settings security password POST error", resolveApiLocale(req));
  }
}
