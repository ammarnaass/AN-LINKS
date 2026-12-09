import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { getDashboardSummaryData } from "@/features/dashboard/server/dashboard-summary.service";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(req: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(req));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const summary = await getDashboardSummaryData(session.user.id);
    return NextResponse.json({ success: true, summary });
  } catch (error) {
    console.error("Dashboard summary error:", error);
    return NextResponse.json({ success: false, error: t.summaryFetchErr }, { status: 500 });
  }
}
