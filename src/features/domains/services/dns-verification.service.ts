import { prisma } from "@/shared/db";
import { ServiceError } from "@/shared/lib/service-error";
import { getActiveSubscriptionWhere } from "@/features/subscriptions/server/active-subscription.helper";
import { syncVercelProjectDomain } from "./vercel-domain-sync.helper";
import {
  checkDnsRecords,
  generateVerificationToken,
  validateDomainFormat,
} from "./dns-record-check.helper";

export {
  checkDnsRecords,
  generateVerificationToken,
  validateDomainFormat,
} from "./dns-record-check.helper";
export type { DomainValidationResult } from "./dns-record-check.helper";

export class CustomDomainQuotaError extends ServiceError {
  status = 403;
  constructor(message?: string) {
    super(
      "DOMAIN_QUOTA_FORBIDDEN",
      403,
      message || {
        ar: "النطاق المخصص متاح لباقات المحترفين والوكالات فقط. يرجى الترقية للمتابعة.",
        en: "Custom domains are exclusive to Pro and Agency plans. Upgrade to continue.",
        fr: "Les domaines personnalisés sont réservés aux offres Pro et Agence.",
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
  const activeSub = await prisma.userSubscription.findFirst({
    where: { userId, ...getActiveSubscriptionWhere() },
    include: { plan: { include: { quotas: true } } },
  });
  if (!activeSub?.plan?.quotas?.allowCustomDomain) {
    throw new CustomDomainQuotaError();
  }
}

export async function getUserCustomDomain(userId: string) {
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      customDomain: true,
      domainVerified: true,
      domainVerificationToken: true,
      domainVerifiedAt: true,
    },
  });

  return profile;
}

export async function setCustomDomain(userId: string, rawDomain: string) {
  await assertCustomDomainQuota(userId);

  const validation = validateDomainFormat(rawDomain);
  if (!validation.valid || !validation.cleanDomain) {
    throw new ServiceError("DOMAIN_INVALID", 400, {
      ar: validation.error || "النطاق غير صالح",
      en: "Invalid custom domain format",
      fr: "Format de domaine personnalisé invalide",
    });
  }

  const domain = validation.cleanDomain;

  const existing = await prisma.profile.findFirst({
    where: {
      customDomain: domain,
      userId: { not: userId },
    },
  });

  if (existing) {
    throw new ServiceError("DOMAIN_TAKEN", 400, {
      ar: "هذا النطاق مرتبط بالفعل بحساب آخر على AN LINKS",
      en: "This domain is already linked to another AN LINKS account",
      fr: "Ce domaine est déjà associé à un autre compte AN LINKS",
    });
  }

  const token = generateVerificationToken();

  const updated = await prisma.profile.update({
    where: { userId },
    data: {
      customDomain: domain,
      domainVerificationToken: token,
      domainVerified: false,
      domainVerifiedAt: null,
    },
    select: {
      customDomain: true,
      domainVerified: true,
      domainVerificationToken: true,
    },
  });

  return updated;
}

export async function verifyCustomDomain(userId: string) {
  await assertCustomDomainQuota(userId);

  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      customDomain: true,
      domainVerificationToken: true,
      domainVerified: true,
    },
  });

  if (!profile || !profile.customDomain || !profile.domainVerificationToken) {
    throw new ServiceError("DOMAIN_NOT_CONFIGURED", 400, {
      ar: "لا يوجد نطاق مخصص قيد الإعداد لهذا الحساب",
      en: "No custom domain is currently configured for this account",
      fr: "Aucun domaine personnalisé n'est configuré pour ce compte",
    });
  }

  if (profile.domainVerified) {
    return { verified: true, domain: profile.customDomain, alreadyVerified: true };
  }

  const check = await checkDnsRecords(profile.customDomain, profile.domainVerificationToken);

  if (check.verified) {
    await prisma.profile.update({
      where: { userId },
      data: {
        domainVerified: true,
        domainVerifiedAt: new Date(),
      },
    });

    const hostingSync = await syncVercelProjectDomain(profile.customDomain, "add");

    return {
      verified: true,
      domain: profile.customDomain,
      method: check.method,
      hostingSynced: hostingSync.synced,
    };
  }

  return {
    verified: false,
    domain: profile.customDomain,
    reason: check.reason,
  };
}

export async function removeCustomDomain(userId: string) {
  const existing = await prisma.profile
    .findUnique({
      where: { userId },
      select: { customDomain: true },
    })
    .catch(() => null);

  await prisma.profile.update({
    where: { userId },
    data: {
      customDomain: null,
      domainVerified: false,
      domainVerificationToken: null,
      domainVerifiedAt: null,
    },
  });

  if (existing?.customDomain) {
    await syncVercelProjectDomain(existing.customDomain, "remove");
  }

  return { success: true };
}
