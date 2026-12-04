import { prisma } from "@/shared/db";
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
  const validation = validateDomainFormat(rawDomain);
  if (!validation.valid || !validation.cleanDomain) {
    throw new Error(validation.error || "النطاق غير صالح");
  }

  const domain = validation.cleanDomain;

  const existing = await prisma.profile.findFirst({
    where: {
      customDomain: domain,
      userId: { not: userId },
    },
  });

  if (existing) {
    throw new Error("هذا النطاق مرتبط بالفعل بحساب آخر على AN LINKS");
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
  const profile = await prisma.profile.findUnique({
    where: { userId },
    select: {
      customDomain: true,
      domainVerificationToken: true,
      domainVerified: true,
    },
  });

  if (!profile || !profile.customDomain || !profile.domainVerificationToken) {
    throw new Error("لا يوجد نطاق مخصص قيد الإعداد لهذا الحساب");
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
