import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { enforceSameOrigin } from "@/shared/lib/request-security";
import { syncAllCurrencyRates } from "@/features/subscriptions/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function POST(request: NextRequest) {
  const csrfBlocked = enforceSameOrigin(request);
  if (csrfBlocked) return csrfBlocked;

  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const body = (await request.json().catch(() => ({}))) as { force?: boolean } | null;
    const result = await syncAllCurrencyRates(guard.user.id, { force: Boolean(body?.force) });
    return NextResponse.json({ success: true, data: result });
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("FOREX_UPSTREAM_")) {
      return NextResponse.json({ success: false, error: t.currencySyncErr }, { status: 502 });
    }
    return safeApiErrorResponse(error, t.currencySyncErr, 500, "Admin currencies sync error");
  }
}
