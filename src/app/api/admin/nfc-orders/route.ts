import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { listAdminNfcOrders } from "@/features/nfc-card/server/nfc-fulfillment.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(req: NextRequest) {
  const guard = await requireAdminSession(req);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(req));

  try {
    const status = req.nextUrl.searchParams.get("status") || undefined;
    const page = Number(req.nextUrl.searchParams.get("page") || "1");
    const limit = Number(req.nextUrl.searchParams.get("limit") || "50");
    const result = await listAdminNfcOrders(status, page, limit);
    return NextResponse.json({ success: true, ...result });
  } catch (error) {
    const httpStatus = error instanceof Error && error.message.includes("غير صالحة") ? 400 : 500;
    return safeApiErrorResponse(error, t.nfcOrdersFetchErr, httpStatus, "Admin NFC orders GET error");
  }
}
