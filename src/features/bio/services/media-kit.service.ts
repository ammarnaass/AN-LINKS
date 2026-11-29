import { prisma } from "@/shared/db";

export interface CreatorMediaKitData {
  username: string;
  displayName: string;
  bio: string | null;
  avatarUrl: string | null;
  location: string | null;
  accentColor: string;
  isVerified: boolean;
  socials: { id: string; network: string; url: string }[];
  stats: {
    totalClicks: number;
    activeLinksCount: number;
    activeProductsCount: number;
    averageRating: number | null;
    reviewsCount: number;
  };
  topCountries: { country: string; clicks: number }[];
  topDevices: { device: string; clicks: number }[];
}

/**
 * Fetches live, database-backed audience & engagement metrics for a creator's public Media Kit.
 * Zero mock or hardcoded numbers: all counts derive from actual Link, LinkClick, and ProductReview rows.
 */
export async function getCreatorMediaKitData(username: string): Promise<CreatorMediaKitData | null> {
  const cleanUsername = decodeURIComponent(username).toLowerCase().trim();
  if (!cleanUsername) return null;

  const user = await prisma.user.findUnique({
    where: { username: cleanUsername },
    select: {
      id: true,
      username: true,
      isSuspended: true,
      profile: {
        select: {
          displayName: true,
          bio: true,
          avatarUrl: true,
          location: true,
          accentColor: true,
          badgeEnabled: true,
          isPublished: true,
        },
      },
      socials: {
        orderBy: { position: "asc" },
        select: { id: true, network: true, url: true },
      },
    },
  });

  if (!user || user.isSuspended || !user.profile || !user.profile.isPublished) {
    return null;
  }

  const [clicksAgg, activeLinksCount, activeProductsCount, reviewsAgg, countryGroups, deviceGroups] =
    await Promise.all([
      prisma.link.aggregate({
        where: { userId: user.id, isActive: true, isArchived: false },
        _sum: { clicksCount: true },
      }),
      prisma.link.count({
        where: { userId: user.id, isActive: true, isArchived: false },
      }),
      prisma.digitalProduct.count({
        where: { creatorId: user.id, isActive: true },
      }),
      prisma.productReview.aggregate({
        where: { creatorId: user.id, isPublished: true },
        _avg: { rating: true },
        _count: { _all: true },
      }),
      prisma.linkClick.groupBy({
        by: ["country"],
        where: { link: { userId: user.id }, country: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { country: "desc" } },
        take: 4,
      }),
      prisma.linkClick.groupBy({
        by: ["device"],
        where: { link: { userId: user.id }, device: { not: null } },
        _count: { _all: true },
        orderBy: { _count: { device: "desc" } },
        take: 4,
      }),
    ]);

  return {
    username: user.username,
    displayName: user.profile.displayName,
    bio: user.profile.bio,
    avatarUrl: user.profile.avatarUrl,
    location: user.profile.location,
    accentColor: user.profile.accentColor || "#4edea3",
    isVerified: Boolean(user.profile.badgeEnabled),
    socials: user.socials,
    stats: {
      totalClicks: clicksAgg._sum.clicksCount ?? 0,
      activeLinksCount,
      activeProductsCount,
      averageRating:
        typeof reviewsAgg._avg.rating === "number"
          ? Math.round(reviewsAgg._avg.rating * 10) / 10
          : null,
      reviewsCount: reviewsAgg._count._all ?? 0,
    },
    topCountries: countryGroups.map((g) => ({
      country: g.country || "UNKNOWN",
      clicks: typeof g._count === "object" && g._count ? g._count._all ?? 0 : 0,
    })),
    topDevices: deviceGroups.map((d) => ({
      device: d.device || "UNKNOWN",
      clicks: typeof d._count === "object" && d._count ? d._count._all ?? 0 : 0,
    })),
  };
}
