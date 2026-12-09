import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server/admin.guard";
import { getPlatformAnalyticsData } from "@/features/admin/services/admin.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getAdminApiCopy } from "@/shared/i18n/utils/admin-api-i18n";

export async function GET(request: NextRequest) {
  const guard = await requireAdminSession(request);
  if (!guard.authorized) return guard.response;
  const t = getAdminApiCopy(resolveApiLocale(request));

  try {
    const locale =
      request.nextUrl?.searchParams?.get("locale") ||
      request.cookies?.get("NEXT_LOCALE")?.value ||
      request.cookies?.get("anlinks_locale")?.value ||
      undefined;
    const analytics = await getPlatformAnalyticsData({ locale });
    return NextResponse.json({ success: true, analytics }, { status: 200 });
  } catch (error) {
    console.error("Admin analytics fetch error:", error);
    return NextResponse.json(
      { success: false, error: t.analyticsFetchErr },
      { status: 500 }
    );
  }
}
