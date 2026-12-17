import { NextRequest, NextResponse } from "next/server";
import { requireAdminSession } from "@/features/admin/server";
import { getPlatformAnalyticsData } from "@/features/admin/server";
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
    const includeSandbox = request.nextUrl?.searchParams?.get("includeSandbox") === "1";
    const includeSeeded =
      request.nextUrl?.searchParams?.get("includeDemo") === "1" ||
      request.nextUrl?.searchParams?.get("includeSeeded") === "1";
    const analytics = await getPlatformAnalyticsData({
      locale,
      includeSandbox,
      includeSeeded,
    });
    return NextResponse.json({ success: true, analytics }, { status: 200 });
  } catch (error) {
    console.error("Admin analytics fetch error:", error);
    return NextResponse.json(
      { success: false, error: t.analyticsFetchErr },
      { status: 500 }
    );
  }
}
