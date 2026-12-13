import { NextRequest, NextResponse } from "next/server";
import { getServerAuthStatus } from "@/features/auth/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import {
  getRecentAccountDeletionRequest,
  submitAccountDeletionRequest,
} from "@/features/settings/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getSettingsApiCopy } from "@/shared/i18n/utils/settings-api-i18n";

export async function GET(req: NextRequest) {
  const t = getSettingsApiCopy(resolveApiLocale(req));
  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const recentRequest = await getRecentAccountDeletionRequest(auth.user.id);
    return NextResponse.json({
      success: true,
      pending: Boolean(recentRequest),
      requestedAt: recentRequest?.createdAt?.toISOString() ?? null,
    });
  } catch {
    return NextResponse.json({ success: false, error: t.deleteStatusErr }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getSettingsApiCopy(resolveApiLocale(req));

  const rateLimit = await enforceRateLimitAsync(req, "account_delete_request", {
    maxAttempts: 5,
    windowMs: 60 * 60 * 1000,
  });
  if (rateLimit) return rateLimit;

  try {
    const auth = await getServerAuthStatus();
    if (!auth.isAuthenticated || !auth.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }
    const userLimited = await enforceRateLimitAsync(
      req,
      "account_delete_request_user",
      { maxAttempts: 5, windowMs: 60 * 60 * 1000 },
      auth.user.id
    );
    if (userLimited) return userLimited;

    const body = await req.json().catch(() => ({}));
    const currentPassword = typeof body?.currentPassword === "string" ? body.currentPassword : "";
    const result = await submitAccountDeletionRequest({ userId: auth.user.id, currentPassword, copy: t });
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    console.error("Account deletion request error:", err);
    return NextResponse.json({ success: false, error: t.deleteSaveErr }, { status: 500 });
  }
}
