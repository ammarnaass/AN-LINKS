import { NextRequest, NextResponse } from "next/server";
import {
  executeAdminPayoutAction,
  listAdminPayoutRequests,
  requireAdminSession,
} from "@/features/admin/server";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const locale = resolveApiLocale(req);
  const t = getAdminApiCopy(locale);

  try {
    const { requests, sarieEnabled } = await listAdminPayoutRequests();
    return NextResponse.json({ success: true, requests, sarieEnabled });
  } catch (error) {
    return safeApiErrorResponse(error, t.adminOpErr, 500, "Admin payouts GET error", locale);
  }
}

export async function PATCH(req: NextRequest) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  const limited = await enforceRateLimitAsync(
    req,
    "admin_payouts",
    { maxAttempts: 20, windowMs: 60 * 1000 },
    guard.user.id
  );
  if (limited) return limited;

  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const result = await executeAdminPayoutAction({ adminUserId: guard.user.id, body, t });
    return NextResponse.json(result.payload, { status: result.status });
  } catch (error) {
    return safeApiErrorResponse(error, t.payoutUpdateErr, 500, "Admin payouts PATCH error");
  }
}
