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

export async function GET() {
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
    }

    const status = await getTwoFactorStatus(auth.user.id);
    return NextResponse.json({ success: true, data: status });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "فشل جلب حالة التحقق الثنائي";
    return NextResponse.json({ success: false, error: msg }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: "غير مصرح" }, { status: 401 });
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
      return NextResponse.json({ success: false, error: "صيغة الطلب غير صالحة" }, { status: 400 });
    }
    const { action, token, password } = body;
    const ip = getClientIp(req);
    const ua = req.headers.get("user-agent") || undefined;

    if (action === "setup") {
      const setupData = await setupTwoFactor(session.user.id);
      return NextResponse.json({ success: true, data: setupData });
    }

    if (action === "verify") {
      if (!token) throw new Error("رمز التحقق مطلوب");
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

    return NextResponse.json({ success: false, error: "إجراء غير معروف" }, { status: 400 });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "فشل تنفيذ إجراء المصادقة الثنائية";
    return NextResponse.json({ success: false, error: msg }, { status: 400 });
  }
}
