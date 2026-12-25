import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server";
import { buildAnalyticsCsvExport } from "@/features/analytics/server";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getCsvExportCopy } from "@/shared/i18n/utils/api-messages";

/**
 * Exports the authenticated creator's analytics (views & link clicks) as a localized UTF-8 BOM CSV.
 */
export async function GET(request: NextRequest) {
  const reqLocale = resolveApiLocale(request, request.nextUrl.searchParams.get("lang"));
  const copy = getCsvExportCopy(reqLocale);
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: copy.unauthorized }, { status: 401 });
    }

    const outcome = await buildAnalyticsCsvExport({
      userId: session.user.id,
      rawRange: request.nextUrl.searchParams.get("range"),
      copy,
    });
    if (outcome.kind === "json") {
      return NextResponse.json(outcome.payload, { status: outcome.status });
    }
    return new NextResponse(outcome.content, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="anlinks-analytics.csv"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    console.error("Analytics CSV export error:", error);
    return NextResponse.json({ success: false, error: copy.exportFailed }, { status: 500 });
  }
}
