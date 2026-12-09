import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { getAdminPlatformAnalytics } from "@/features/admin/server/admin-links.service";
import { safeApiErrorResponse } from "@/shared/lib/safe-api-error";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const analytics = await getAdminPlatformAnalytics();
    return NextResponse.json({
      success: true,
      ...analytics,
      data: analytics,
    });
  } catch (error) {
    return safeApiErrorResponse(error, t.linksAnalyticsFetchErr, 500, "Admin links analytics GET error");
  }
}

