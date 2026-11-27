import { NextRequest, NextResponse } from "next/server";
import { getToken } from "next-auth/jwt";
import { resolveAuthSecret } from "@/features/auth/server/auth-secret";
import { verifyTwoFactorCodeOrBackup } from "@/features/settings/server/two-factor.service";
import { OAUTH_2FA_COOKIE, signOAuth2faProof } from "@/features/auth/server/oauth-2fa.service";
import { enforceRateLimitAsync } from "@/lib/rate-limiter";

export async function POST(request: NextRequest) {
  const limited = await enforceRateLimitAsync(request, "oauth_2fa_verify", {
    maxAttempts: 8,
    windowMs: 5 * 60 * 1000,
  });
  if (limited) return limited;

  try {
    const token = await getToken({
      req: request,
      secret: resolveAuthSecret() || undefined,
    });
    const user = token as { id?: string; sessionToken?: string } | null;
    if (!user?.id || !user?.sessionToken) {
      return NextResponse.json({ success: false, error: "جلسة الدخول غير صالحة أو منتهية" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const totpCode = typeof body.totpCode === "string" ? body.totpCode.trim() : "";
    if (!totpCode) {
      return NextResponse.json({ success: false, error: "يرجى إدخال رمز التحقق الثنائي" }, { status: 400 });
    }

    const isValid = await verifyTwoFactorCodeOrBackup(user.id, totpCode);
    if (!isValid) {
      return NextResponse.json({ success: false, error: "رمز التحقق الثنائي غير صحيح" }, { status: 403 });
    }

    const proof = signOAuth2faProof(user.id, user.sessionToken);
    const res = NextResponse.json({ success: true });
    res.cookies.set(OAUTH_2FA_COOKIE, proof, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
    return res;
  } catch (error) {
    console.error("OAuth 2FA verification error:", error);
    return NextResponse.json({ success: false, error: "تعذر إتمام التحقق الثنائي" }, { status: 500 });
  }
}
