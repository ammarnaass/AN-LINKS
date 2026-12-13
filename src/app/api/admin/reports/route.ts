import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession, getAdminReports } from "@/features/admin/server";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession();
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const status = request.nextUrl.searchParams.get("status") || undefined;
    const reports = await getAdminReports(status);
    return NextResponse.json({ success: true, reports }, { status: 200 });
  } catch (error) {
    return safeApiErrorResponse(error, t.adminOpErr, 500, "Admin reports GET error");
  }
}
