import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { PasswordStepUpError } from "@/features/auth/server/password-stepup.helper";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  getProfileData,
  updateProfileData,
} from "@/features/settings/server/profile.service";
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

    const data = await getProfileData(auth.user.id);
    return NextResponse.json({ success: true, data });
  } catch (err: unknown) {
    return safeApiErrorResponse(err, t.profileFetchErr, 500, "Settings profile GET error");
  }
}

export async function PUT(req: NextRequest) {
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
      "settings_profile",
      { maxAttempts: 10, windowMs: 60 * 1000 },
      auth.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: t.invalidPayload }, { status: 400 });
    }
    const updated = await updateProfileData(
      auth.user.id,
      body,
      auth.sessionToken ?? undefined
    );
    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    const status = err instanceof PasswordStepUpError ? err.status : 400;
    const msg = err instanceof Error ? err.message : t.profileUpdateErr;
    return NextResponse.json({ success: false, error: msg }, { status });
  }
}
