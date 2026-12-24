import { NextRequest, NextResponse } from "next/server";
import { listAdminUserSubscriptions, requireAdminSession } from "@/features/admin/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const sp = request.nextUrl.searchParams;
    const data = await listAdminUserSubscriptions({
      search: sp.get("search") || undefined,
      planSlug: sp.get("planSlug") || undefined,
      status: sp.get("status") || undefined,
      source: sp.get("source") || undefined,
      page: sp.get("page") ? Number(sp.get("page")) : undefined,
      pageSize: sp.get("pageSize") ? Number(sp.get("pageSize")) : undefined,
    });
    return NextResponse.json({ success: true, ...data }, { status: 200 });
  } catch (error) {
    return safeApiErrorResponse(error, t.adminOpErr, 500, "Admin subscribers GET error");
  }
}
