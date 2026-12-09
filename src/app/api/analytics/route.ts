import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/features/auth/server/auth.options";
import { prisma } from "@/shared/db";
import { UserAnalyticsSummary } from "@/features/analytics/types/analytics.types";
import { aggregateAnalyticsBreakdowns } from "@/features/analytics/services/analytics-breakdown.service";
import { getCreatorRevenueFunnel } from "@/features/analytics/services/revenue-analytics.service";
import { getNormalizedDate } from "@/features/analytics/services/tracking.service";
import { getCreatorQuotaEntitlements } from "@/features/subscriptions/server";
import { normalizeLocale, toIntlLocale } from "@/shared/i18n/utils/direction";
import { resolveApiLocale } from "@/shared/i18n/utils/public-html-locale";
import { getStudioApiCopy } from "@/shared/i18n/utils/studio-api-i18n";

export async function GET(request: NextRequest) {
  const t = getStudioApiCopy(resolveApiLocale(request));
  try {
    const session = await getServerSession(authOptions);
    if (!session?.user?.id) {
      return NextResponse.json({ success: false, error: t.unauthorized }, { status: 401 });
    }

    const user = await prisma.user.findUnique({
      where: { id: session.user.id },
      select: { username: true, role: true },
    });

    if (!user) {
      return NextResponse.json({ success: false, error: t.userNotFound }, { status: 404 });
    }

    const canViewDetailed =
      user.role === "ADMIN" ||
      typeof (prisma as { userSubscription?: { findUnique?: unknown } }).userSubscription?.findUnique !== "function"
        ? true
        : (await getCreatorQuotaEntitlements(session.user.id)).allowDetailedAnalytics;

    const rawRange = Number(request.nextUrl.searchParams.get("range"));
    const rangeDays = rawRange === 7 || rawRange === 30 ? rawRange : 14;
    const intlLocale = toIntlLocale(
      normalizeLocale(request.nextUrl.searchParams.get("locale") || request.cookies.get("anlinks_locale")?.value)
    );
    const todayUtc = getNormalizedDate(new Date());
    const sinceDate = new Date(todayUtc);
    sinceDate.setUTCDate(sinceDate.getUTCDate() - (rangeDays - 1));
    const prevSinceDate = new Date(sinceDate);
    prevSinceDate.setUTCDate(prevSinceDate.getUTCDate() - rangeDays);

    const [dailyViews, userLinks, prevLinkStats] = await Promise.all([
      prisma.dailyProfileStat.findMany({
        where: {
          username: user.username,
          date: { gte: sinceDate },
        },
        orderBy: { date: "asc" },
      }),
      prisma.link.findMany({
        where: { userId: session.user.id },
        include: {
          stats: {
            where: { date: { gte: sinceDate } },
          },
        },
      }),
      prisma.dailyLinkStat.aggregate({
        where: {
          link: { userId: session.user.id },
          date: { gte: prevSinceDate, lt: sinceDate },
        },
        _sum: { clicks: true },
      }),
    ]);

    const totalViews = dailyViews.reduce((acc, curr) => acc + curr.views, 0);
    const linkClicksMap = new Map<string, number>();
    let totalClicks = 0;

    for (const link of userLinks) {
      const clicks = link.stats.reduce((acc, s) => acc + s.clicks, 0);
      linkClicksMap.set(link.id, clicks);
      totalClicks += clicks;
    }

    const averageCtr = totalViews > 0 ? Number(((totalClicks / totalViews) * 100).toFixed(1)) : 0;

    const dates = Array.from({ length: rangeDays }).map((_, i) => {
      const d = new Date(todayUtc);
      d.setUTCDate(d.getUTCDate() - (rangeDays - 1 - i));
      return {
        iso: d.toISOString().split("T")[0],
        label: d.toLocaleDateString(intlLocale, { month: "short", day: "numeric", timeZone: "UTC" }),
      };
    });

    const chartData = dates.map((d) => {
      const viewRecord = dailyViews.find((v) => v.date.toISOString().startsWith(d.iso));
      let dayClicks = 0;
      for (const link of userLinks) {
        const stat = link.stats.find((s) => s.date.toISOString().startsWith(d.iso));
        if (stat) dayClicks += stat.clicks;
      }
      return {
        date: d.label,
        views: viewRecord ? viewRecord.views : 0,
        clicks: dayClicks,
      };
    });

    const topLinks = userLinks
      .map((l) => {
        const clicks = linkClicksMap.get(l.id) || 0;
        const ctr = totalViews > 0 ? Number(((clicks / totalViews) * 100).toFixed(1)) : 0;
        return {
          id: l.id,
          title: l.title,
          url: l.url,
          clicks,
          ctr,
        };
      })
      .sort((a, b) => b.clicks - a.clicks);

    const userLinkIds = userLinks.map((l) => l.id);
    const [{ trafficSources, countries, devices, utmClicks }, revenueFunnel] = await Promise.all([
      aggregateAnalyticsBreakdowns(userLinkIds, sinceDate, { includeFallback: false }),
      getCreatorRevenueFunnel({
        creatorId: session.user.id,
        username: user.username,
        sinceDate,
        prevSinceDate,
        currentViews: totalViews,
      }),
    ]);

    const prevClicks = prevLinkStats._sum.clicks ?? 0;
    const clicksGrowthPct =
      prevClicks > 0
        ? Math.round(((totalClicks - prevClicks) / prevClicks) * 1000) / 10
        : totalClicks > 0
          ? 100
          : 0;
    const topLinkClicks = topLinks[0]?.clicks ?? 0;
    const topLinkSharePct =
      totalClicks > 0 ? Math.round((topLinkClicks / totalClicks) * 1000) / 10 : 0;

    const summary: UserAnalyticsSummary & { analyticsLimited?: boolean } = {
      totalViews,
      totalClicks,
      averageCtr,
      viewsGrowthPct: revenueFunnel.viewsGrowthPct,
      clicksGrowthPct,
      topLinkSharePct,
      revenueFunnel: canViewDetailed
        ? revenueFunnel
        : { ...revenueFunnel, utmBreakdown: [] },
      chartData,
      topLinks,
      trafficSources: canViewDetailed ? trafficSources : [],
      countries: canViewDetailed ? countries : [],
      devices: canViewDetailed ? devices : [],
      utmClicks: canViewDetailed ? utmClicks : [],
      ...(canViewDetailed ? {} : { analyticsLimited: true }),
    };

    return NextResponse.json({ success: true, analytics: summary });
  } catch (error) {
    console.error("User analytics fetch error:", error);
    return NextResponse.json({ success: false, error: t.analyticsFetchErr }, { status: 500 });
  }
}

