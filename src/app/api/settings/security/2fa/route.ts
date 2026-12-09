import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server/session-guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync, getClientIp } from "@/shared/lib/rate-limiter";
import {
  getTwoFactorStatus,
  setupTwoFactor,
  verifyAndEnableTwoFactor,
  disableTwoFactor,
} from "@/features/settings/server/two-factor.service";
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
    const session = { user: auth.user };

    const limited = await enforceRateLimitAsync(
      req,
      "2fa_user",
      {
        maxAttempts: 10,
        windowMs: 15 * 60 * 1000,
      },
      session.user.id
    );
    if (limited) return limited;

    const body = await req.json().catch(() => null);
    if (!body || typeof body !== "object") {
      return NextResponse.json({ success: false, error: t.invalidRequest }, { status: 400 });
    }
    const { action, token, password } = body;
    const ip = getClientIp(req);
    const ua = req.headers.get("user-agent") || undefined;

    if (action === "setup") {
      const setupData = await setupTwoFactor(session.user.id);
      return NextResponse.json({ success: true, data: setupData });
    }

    if (action === "verify") {
      if (!token) throw new Error(t.twoFaErr);
      const result = await verifyAndEnableTwoFactor(
        session.user.id,
        token,
        ip,
        ua,
        auth.sessionToken ?? undefined
      );
      return NextResponse.json(result);
    }

    if (action === "disable") {
      const credential =
        typeof password === "string"
          ? password
          : typeof token === "string"
            ? token
            : "";
      const result = await disableTwoFactor(session.user.id, credential, ip, ua);
      return NextResponse.json(result);
    }

    return NextResponse.json({ success: false, error: t.unknownAction }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : t.twoFaErr;
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
