import { NextRequest, NextResponse } from "next/server";
import {
  handleAdminNewsletterAction,
  listAdminNewsletterOverview,
  requireAdminSession,
} from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(req: NextRequest) {
  const t = getAdminApiCopy(resolveApiLocale(req));
  try {
    const guard = await requireAdminSession(req);
    if (!guard.authorized) return guard.response;

    const url = req?.url ? new URL(req.url) : null;
    const data = await listAdminNewsletterOverview(
      Number(url?.searchParams.get("page") || 1),
      Number(url?.searchParams.get("limit") || 50)
    );
    return NextResponse.json({ success: true, ...data });
  } catch (error) {
    return safeApiErrorResponse(error, t.newsletterFetchErr, 500, "Admin newsletter GET error");
  }
}

export async function POST(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const guard = await requireAdminSession(req);
    if (!guard.authorized) return guard.response;
    const limited = await enforceRateLimitAsync(req, "admin_newsletter", { maxAttempts: 15, windowMs: 60 * 1000 }, guard.user.id);
    if (limited) return limited;

    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const outcome = await handleAdminNewsletterAction({
      adminUserId: guard.user.id,
      body,
      t,
    });
    return NextResponse.json(outcome.payload, { status: outcome.status });
  } catch (error) {
    return safeApiErrorResponse(error, t.adminOpErr, 500, "Admin newsletter POST error");
  }
}
