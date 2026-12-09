import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { enforceRateLimitAsync } from "@/shared/lib/rate-limiter";
import { NfcRefundError, refundNfcOrderByAdmin } from "@/features/nfc-card/server/nfc-refund.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

interface RouteParams {
  params: Promise<{ id: string }>;
}

export async function POST(req: NextRequest, { params }: RouteParams) {
  const csrfBlocked = enforceSameOrigin(req);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  const limited = await enforceRateLimitAsync(
    req,
    "admin_nfc_refund",
    { maxAttempts: 15, windowMs: 60 * 1000 },
    guard.user.id
  );
  if (limited) return limited;

  try {
    const { id } = await params;
    const body = await req.json().catch(() => ({}));
    const reason = typeof body.reason === "string" && body.reason.trim() ? body.reason.trim().slice(0, 200) : undefined;
    const result = await refundNfcOrderByAdmin(id, guard.user.id, reason);
    return NextResponse.json({ success: true, order: result.order });
  } catch (error: unknown) {
    if (error instanceof NfcRefundError) {
      return NextResponse.json({ success: false, error: error.message }, { status: error.status });
    }
    return safeApiErrorResponse(error, t.nfcRefundErr, 500, "Admin NFC refund error");
  }
}
