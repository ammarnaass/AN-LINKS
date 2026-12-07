import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { escapeCsvCell } from "@/shared/utils/csv";
import { getNormalizedDate } from "@/features/analytics/services/tracking.service";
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

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { username: true },
    });
    if (!user) {
      return NextResponse.json({ success: false, error: copy.userNotFound }, { status: 404 });
    }

    const rawRange = Number(request.nextUrl.searchParams.get("range"));
    const rangeDays = rawRange === 7 || rawRange === 14 ? rawRange : 30;
    const sinceDate = getNormalizedDate(new Date());
    sinceDate.setUTCDate(sinceDate.getUTCDate() - rangeDays);

    const [dailyViews, userLinks] = await Promise.all([
      prisma.dailyProfileStat.findMany({
        where: { username: user.username, date: { gte: sinceDate } },
        orderBy: { date: "asc" },
      }),
      prisma.link.findMany({
        where: { userId: session.user.id },
        orderBy: { clicksCount: "desc" },
        select: { title: true, url: true, clicksCount: true, isActive: true },
      }),
    ]);

    const lines: string[] = [];
    lines.push(copy.viewsHeader);
    for (const v of dailyViews) {
      lines.push([escapeCsvCell(v.date.toISOString().split("T")[0]), escapeCsvCell(v.views)].join(","));
    }

    lines.push("");
    lines.push(copy.linksHeader);
    for (const l of userLinks) {
      lines.push(
        [
          escapeCsvCell(l.title),
          escapeCsvCell(l.url),
          escapeCsvCell(l.clicksCount),
          escapeCsvCell(l.isActive ? copy.active : copy.hidden),
        ].join(",")
      );
    }

    const csvContent = `\uFEFF${lines.join("\n")}`;
    return new NextResponse(csvContent, {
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
