import { prisma } from "@/shared/db";
import { PlatformCategory } from "@prisma/client";
import type { PlatformDTO } from "@/features/links";
import type { PlatformUpsertInput } from "../types/admin.types";

/** List all configured social/link platforms with usage counts for admin management. */
export async function getAdminPlatforms(): Promise<PlatformDTO[]> {
  const platforms = await prisma.platform.findMany({
    orderBy: { sortOrder: "asc" },
    include: { _count: { select: { links: true, clicks: true } } },
  });

  return platforms.map((p) => ({
    id: p.id,
    slug: p.slug,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    category: p.category,
    defaultIcon: p.defaultIcon,
    brandColor: p.brandColor,
    domainPattern: p.domainPattern,
    urlPlaceholder: p.urlPlaceholder,
    isEnabled: p.isEnabled,
    isVerified: p.isVerified,
    sortOrder: p.sortOrder,
    createdAt: p.createdAt.toISOString(),
    updatedAt: p.updatedAt.toISOString(),
    _count: { links: p._count.links, clicks: p._count.clicks },
  }));
}

/** Create a new curated platform entry after asserting unique slug. */
export async function createPlatform(input: PlatformUpsertInput) {
  const cleanSlug = input.slug.trim().toLowerCase();
  const existing = await prisma.platform.findUnique({ where: { slug: cleanSlug } });
  if (existing) throw new Error("رمز المنصة (Slug) مستخدم بالفعل");

  return prisma.platform.create({
    data: {
      slug: cleanSlug,
      nameAr: input.nameAr.trim(),
      nameEn: input.nameEn.trim(),
      category: input.category as PlatformCategory,
      defaultIcon: input.defaultIcon.trim(),
      brandColor: input.brandColor.trim(),
      domainPattern: input.domainPattern.trim(),
      urlPlaceholder: input.urlPlaceholder.trim(),
      isEnabled: input.isEnabled !== undefined ? input.isEnabled : true,
      sortOrder: input.sortOrder !== undefined ? input.sortOrder : 0,
    },
  });
}

/** Update platform display metadata, sorting, or enable status. */
export async function updatePlatform(id: string, input: Partial<PlatformUpsertInput>) {
  return prisma.platform.update({
    where: { id },
    data: {
      ...(input.slug ? { slug: input.slug.trim().toLowerCase() } : {}),
      ...(input.nameAr ? { nameAr: input.nameAr.trim() } : {}),
      ...(input.nameEn ? { nameEn: input.nameEn.trim() } : {}),
      ...(input.category ? { category: input.category as PlatformCategory } : {}),
      ...(input.defaultIcon ? { defaultIcon: input.defaultIcon.trim() } : {}),
      ...(input.brandColor ? { brandColor: input.brandColor.trim() } : {}),
      ...(input.domainPattern !== undefined ? { domainPattern: input.domainPattern.trim() } : {}),
      ...(input.urlPlaceholder !== undefined ? { urlPlaceholder: input.urlPlaceholder.trim() } : {}),
      ...(input.isEnabled !== undefined ? { isEnabled: input.isEnabled } : {}),
      ...(input.sortOrder !== undefined ? { sortOrder: input.sortOrder } : {}),
    },
  });
}

/** Remove platform definition by ID. */
export async function deletePlatform(id: string) {
  return prisma.platform.delete({ where: { id } });
}
