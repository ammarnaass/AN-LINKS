import { prisma } from "@/shared/db";
import { ServiceError } from "@/shared/lib/service-error";
import { getActiveAdminGrantWhere, getActiveSubscriptionWhere } from "@/shared/server";

export class CustomDomainQuotaError extends ServiceError {
  status = 403;
  constructor(message?: string) {
    super(
      "DOMAIN_QUOTA_FORBIDDEN",
      403,
      message || {
        ar: "النطاق المخصص متاح لباقتي المحترفين والأعمال فقط. يرجى الترقية للمتابعة.",
        en: "Custom domains are exclusive to Pro and Business plans. Upgrade to continue.",
        fr: "Les domaines personnalisés sont réservés aux offres Pro et Business.",
      }
    );
  }
}

export async function assertCustomDomainQuota(userId: string): Promise<void> {
  if (typeof prisma.userSubscription?.findFirst !== "function") {
    return;
  }
  const user = await prisma.user?.findUnique?.({
    where: { id: userId },
    select: { role: true },
  });
  if (user?.role === "ADMIN") {
    return;
  }
  const [activeSub, activeGrant] = await Promise.all([
    prisma.userSubscription.findFirst({
      where: { userId, ...getActiveSubscriptionWhere() },
      include: { plan: { include: { quotas: true } } },
    }),
    typeof prisma.adminSubscriptionGrant?.findFirst === "function"
      ? prisma.adminSubscriptionGrant.findFirst({
          where: { userId, ...getActiveAdminGrantWhere() },
          orderBy: { createdAt: "desc" },
          include: { plan: { include: { quotas: true } } },
        })
      : Promise.resolve(null),
  ]);
  if (!activeSub?.plan?.quotas?.allowCustomDomain && !activeGrant?.plan?.quotas?.allowCustomDomain) {
    throw new CustomDomainQuotaError();
  }
}
