import { prisma } from "@/shared/db";
import type { AdminLinksQuery, AdminLinksResponse } from "../types/admin.types";
import {
  getAdminPlatforms,
  createPlatform,
  updatePlatform,
  deletePlatform,
} from "./admin-platforms.service";
import { buildAdminLinksWhere, resolveAdminLinksPagination } from "./admin-links.query.helper";

export { getAdminPlatforms, createPlatform, updatePlatform, deletePlatform };
export { getAdminPlatformAnalytics } from "./admin-platform-analytics.service";

export async function getAdminLinks(query: AdminLinksQuery = {}): Promise<AdminLinksResponse> {
  const { page, limit, skip } = resolveAdminLinksPagination(query);
  const where = buildAdminLinksWhere(query);

  const [total, links] = await Promise.all([
    prisma.link.count({ where }),
    prisma.link.findMany({
      where,
      orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }],
      skip,
      take: limit,
      include: {
        user: { select: { id: true, email: true, username: true, profile: { select: { displayName: true } } } },
        platform: { select: { id: true, slug: true, nameAr: true, nameEn: true, brandColor: true } },
      },
    }),
  ]);

  return {
    items: links.map((l) => ({
      id: l.id,
      title: l.title,
      url: l.url,
      clicksCount: l.clicksCount,
      isActive: l.isActive,
      isPinned: l.isPinned,
      isArchived: l.isArchived,
      user: {
        id: l.user.id,
        name: l.user.profile?.displayName || null,
        email: l.user.email,
        username: l.user.username,
      },
      platform: l.platform,
      createdAt: l.createdAt.toISOString(),
    })),
    total,
    page,
    totalPages: Math.ceil(total / limit) || 1,
  };
}

export async function updateAdminLink(
  id: string,
  input: { isActive?: boolean; isPinned?: boolean; isArchived?: boolean }
) {
  return prisma.link.update({
    where: { id },
    data: {
      ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
      ...(input.isPinned !== undefined ? { isPinned: input.isPinned } : {}),
      ...(input.isArchived !== undefined ? { isArchived: input.isArchived } : {}),
    },
  });
}
