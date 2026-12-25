import { prisma } from "@/shared/db";
import type { AdminPlatformAnalyticsResponse } from "../types/admin.types";

export async function getAdminPlatformAnalytics(): Promise<AdminPlatformAnalyticsResponse> {
  const [totalLinks, linkClickCount, sumClicks, activePlatformsCount, platforms, deviceGroups, countryGroups, topLinks] =
    await Promise.all([
      prisma.link.count(),
      prisma.linkClick.count(),
      prisma.link.aggregate({ _sum: { clicksCount: true } }),
      prisma.platform.count({ where: { isEnabled: true } }),
      prisma.platform.findMany({
        orderBy: { sortOrder: "asc" },
        include: { _count: { select: { links: true, clicks: true } } },
      }),
      prisma.linkClick.groupBy({ by: ["device"], _count: { _all: true } }),
      prisma.linkClick.groupBy({ by: ["country"], _count: { _all: true }, orderBy: { _count: { country: "desc" } }, take: 10 }),
      prisma.link.findMany({
        where: { isActive: true },
        orderBy: { clicksCount: "desc" },
        take: 10,
        include: { user: { select: { username: true, profile: { select: { displayName: true } } } } },
      }),
    ]);

  const totalClicks = Math.max(linkClickCount, sumClicks._sum.clicksCount || 0);
  const totalDeviceClicks = deviceGroups.reduce((acc, curr) => acc + curr._count._all, 0);
  const totalCountryClicks = countryGroups.reduce((acc, curr) => acc + curr._count._all, 0);
  const countryDenominator = Math.max(linkClickCount, totalCountryClicks);

  return {
    totalLinks,
    totalClicks,
    activePlatformsCount,
    platformBreakdown: platforms.map((p) => ({
      slug: p.slug,
      nameAr: p.nameAr,
      nameEn: p.nameEn,
      brandColor: p.brandColor,
      clicks: p._count.clicks,
      linksCount: p._count.links,
    })),
    deviceBreakdown: deviceGroups.map((g) => ({
      device: g.device || "UNKNOWN",
      count: g._count._all,
      percentage: totalDeviceClicks > 0 ? Math.round((g._count._all / totalDeviceClicks) * 1000) / 10 : 0,
    })),
    countryBreakdown: countryGroups.map((g) => ({
      country: g.country || "UNKNOWN",
      count: g._count._all,
      percentage: countryDenominator > 0 ? Math.round((g._count._all / countryDenominator) * 1000) / 10 : 0,
    })),
    topLinks: topLinks.map((l) => ({
      id: l.id,
      title: l.title,
      url: l.url,
      clicksCount: l.clicksCount,
      username: l.user.profile?.displayName || l.user.username || "مستخدم",
    })),
  };
}
