import type { Prisma } from "@prisma/client";
import type { UpsertPlanInput } from "../../types/admin.types";

export function buildPlanUpdateData(
  input: UpsertPlanInput,
  slug: string,
  featuresPayload: Prisma.InputJsonValue | undefined
): Prisma.SubscriptionPlanUpdateInput {
  return {
    slug,
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn.trim(),
    descriptionAr: input.descriptionAr?.trim() || null,
    descriptionEn: input.descriptionEn?.trim() || null,
    badgeAr: input.badgeAr?.trim() || null,
    badgeEn: input.badgeEn?.trim() || null,
    ...(input.isPopular !== undefined && { isPopular: Boolean(input.isPopular) }),
    ...(featuresPayload !== undefined && { featuresJson: featuresPayload }),
    ...(input.isActive !== undefined && { isActive: Boolean(input.isActive) }),
    ...(input.sortOrder !== undefined && { sortOrder: Number(input.sortOrder) }),
  };
}

export function buildPlanCreateData(
  input: UpsertPlanInput,
  slug: string,
  featuresPayload: Prisma.InputJsonValue | undefined
): Prisma.SubscriptionPlanCreateInput {
  return {
    slug,
    nameAr: input.nameAr.trim(),
    nameEn: input.nameEn.trim(),
    descriptionAr: input.descriptionAr?.trim() || null,
    descriptionEn: input.descriptionEn?.trim() || null,
    badgeAr: input.badgeAr?.trim() || null,
    badgeEn: input.badgeEn?.trim() || null,
    isPopular: Boolean(input.isPopular ?? false),
    ...(featuresPayload !== undefined && { featuresJson: featuresPayload }),
    isActive: input.isActive ?? true,
    sortOrder: input.sortOrder ?? 0,
  };
}
