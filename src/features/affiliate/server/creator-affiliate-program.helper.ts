import { prisma } from "@/shared/db";
import type { CreatorAffiliateProgramDTO } from "../types/creator-affiliate.types";

/** Resolve canonical application base URL for public affiliate referral links. */
export function getAppBaseUrl(): string {
  return (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://anlinks.dev").replace(/\/$/, "");
}

/** Load creator affiliate program configuration or provision default active settings. */
export async function getOrCreateAffiliateProgram(
  userId: string
): Promise<CreatorAffiliateProgramDTO> {
  const existing = await prisma.creatorAffiliateProgram.findUnique({ where: { userId } });
  if (existing) {
    return {
      ...existing,
      createdAt: existing.createdAt.toISOString(),
      updatedAt: existing.updatedAt.toISOString(),
    };
  }

  const created = await prisma.creatorAffiliateProgram.create({
    data: {
      userId,
      isEnabled: true,
      defaultCommissionRate: 20.0,
      cookieDurationDays: 30,
      allowSelfReferrals: false,
    },
  });

  return {
    ...created,
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
  };
}

/** Update creator affiliate program configuration with clamped bounds. */
export async function updateCreatorAffiliateProgram(
  userId: string,
  body: {
    isEnabled?: unknown;
    defaultCommissionRate?: unknown;
    cookieDurationDays?: unknown;
    allowSelfReferrals?: unknown;
  }
): Promise<CreatorAffiliateProgramDTO> {
  const program = await getOrCreateAffiliateProgram(userId);
  const rawRate = Number(body.defaultCommissionRate);
  const rawCookieDays = Number(body.cookieDurationDays);

  const updated = await prisma.creatorAffiliateProgram.update({
    where: { id: program.id },
    data: {
      isEnabled: body.isEnabled !== undefined ? Boolean(body.isEnabled) : program.isEnabled,
      defaultCommissionRate:
        body.defaultCommissionRate !== undefined && Number.isFinite(rawRate)
          ? Math.max(1, Math.min(90, rawRate))
          : program.defaultCommissionRate,
      cookieDurationDays:
        body.cookieDurationDays !== undefined && Number.isFinite(rawCookieDays)
          ? Math.max(1, Math.min(180, rawCookieDays))
          : program.cookieDurationDays,
      allowSelfReferrals:
        body.allowSelfReferrals !== undefined
          ? Boolean(body.allowSelfReferrals)
          : program.allowSelfReferrals,
    },
  });

  return {
    ...updated,
    createdAt: updated.createdAt.toISOString(),
    updatedAt: updated.updatedAt.toISOString(),
  };
}
