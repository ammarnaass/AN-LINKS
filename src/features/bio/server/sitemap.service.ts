import { prisma } from "@/shared/db";

export interface PublishedSitemapProfile {
  username: string;
  updatedAt: Date;
}

/** Fetches active, published, SEO-indexed creator profiles for dynamic sitemap.xml generation. */
export async function listPublishedSitemapProfiles(): Promise<PublishedSitemapProfile[]> {
  return prisma.user.findMany({
    where: {
      isSuspended: false,
      isDeleted: false,
      profile: {
        isPublished: true,
        seoIndexing: true,
      },
    },
    select: {
      username: true,
      updatedAt: true,
    },
    take: 5000,
  });
}
