import { prisma } from "@/shared/db";
import { recordVariantClickTx, resolveLinkVariant } from "./link-ab.service";

/** Looks up a link and user/profile visibility metadata for `/go/[id]` redirect handling. */
export async function findRedirectLinkById(id: string) {
  return prisma.link.findUnique({
    where: { id },
    include: {
      user: {
        select: {
          isSuspended: true,
          isDeleted: true,
          profile: { select: { isPublished: true } },
        },
      },
      platform: { select: { isEnabled: true } },
    },
  });
}

/** Resolves A/B variant URL selection for a redirectable link. */
export function resolveRedirectVariant(link: Parameters<typeof resolveLinkVariant>[0]) {
  return resolveLinkVariant(link);
}

/** Persists an A/B variant click hit using the shared Prisma client inside background execution. */
export async function recordRedirectVariantClick(
  linkId: string,
  variant: "A" | "B"
): Promise<void> {
  await recordVariantClickTx(prisma, linkId, variant);
}
