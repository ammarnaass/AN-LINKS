import { prisma } from "@/shared/db";
import {
  CreatorAffiliateProgramDTO,
  AffiliateLinkDTO,
  CreateAffiliateLinkInput,
} from "../types/creator-affiliate.types";
import {
  normalizeAffiliateCode,
  normalizeCommissionToSar,
  recordAffiliateConversionIfAttributed,
} from "./creator-affiliate-conversion.helper";

export {
  normalizeAffiliateCode,
  normalizeCommissionToSar,
  recordAffiliateConversionIfAttributed,
};

export function getAppBaseUrl(): string {
  return (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://anlinks.dev").replace(/\/$/, "");
}

export async function getOrCreateAffiliateProgram(
  userId: string
): Promise<CreatorAffiliateProgramDTO> {
  const existing = await prisma.creatorAffiliateProgram.findUnique({
    where: { userId },
  });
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

export async function createAffiliateLink(
  input: CreateAffiliateLinkInput
): Promise<AffiliateLinkDTO> {
  const cleanCode = normalizeAffiliateCode(input.affiliateCode);
  if (!cleanCode || cleanCode.length < 3) {
    throw new Error("رمز الإحالة يجب أن يحتوي على 3 خانات على الأقل");
  }

  const creator = await prisma.user.findUnique({
    where: { username: input.creatorUsername.toLowerCase().trim() },
    select: { id: true, username: true },
  });
  if (!creator) {
    throw new Error("صانع المحتوى المطلوب غير موجود");
  }

  const program = await getOrCreateAffiliateProgram(creator.id);
  if (!program.isEnabled) {
    throw new Error("برنامج التسويق بالعمولة معطل حالياً من قِبل صانع المحتوى");
  }
  if (!program.allowSelfReferrals && input.affiliateUserId === creator.id) {
    throw new Error("لا يسمح هذا البرنامج بإنشاء رابط إحالة ذاتي لنفس الحساب");
  }

  const targetType = (input.targetType || "BIO").toUpperCase();
  if (!["BIO", "PRODUCT", "SERVICE"].includes(targetType)) {
    throw new Error("نوع الهدف المطلوب للإحالة غير صالح");
  }
  const cleanTargetId = typeof input.targetId === "string" ? input.targetId.trim() || null : null;
  if (targetType === "PRODUCT") {
    if (!cleanTargetId || typeof (prisma.digitalProduct as unknown as { findFirst?: unknown })?.findFirst === "function") {
      const prod = cleanTargetId
        ? await prisma.digitalProduct.findFirst({
          where: { id: cleanTargetId, creatorId: creator.id },
          select: { id: true },
        })
        : null;
      if (!prod) throw new Error("المنتج المحدد غير تابع لهذا المتجر");
    }
  } else if (targetType === "SERVICE") {
    if (!cleanTargetId || typeof (prisma.consultationService as unknown as { findFirst?: unknown })?.findFirst === "function") {
      const svc = cleanTargetId
        ? await prisma.consultationService.findFirst({
          where: { id: cleanTargetId, creatorId: creator.id },
          select: { id: true },
        })
        : null;
      if (!svc) throw new Error("الخدمة المحددة غير تابعة لهذا المتجر");
    }
  }

  const existingCode = await prisma.affiliateLink.findUnique({
    where: { affiliateCode: cleanCode },
  });
  if (existingCode) {
    throw new Error("رمز الإحالة مستخدم بالفعل، يرجى اختيار رمز آخر");
  }

  const boundedRate =
    input.affiliateUserId === creator.id &&
      typeof input.customRate === "number" &&
      Number.isFinite(input.customRate)
      ? Math.max(1, Math.min(90, input.customRate))
      : null;

  const created = await prisma.affiliateLink.create({
    data: {
      programId: program.id,
      affiliateUserId: input.affiliateUserId,
      affiliateCode: cleanCode,
      targetType,
      targetId: targetType === "BIO" ? null : cleanTargetId,
      customRate: boundedRate,
      isActive: true,
    },
  });

  return {
    ...created,
    targetType: created.targetType as AffiliateLinkDTO["targetType"],
    createdAt: created.createdAt.toISOString(),
    updatedAt: created.updatedAt.toISOString(),
    referralUrl: `${getAppBaseUrl()}/ref/${cleanCode}`,
  };
}

export async function getAffiliateLinksForUser(
  userId: string
): Promise<AffiliateLinkDTO[]> {
  const links = await prisma.affiliateLink.findMany({
    where: { affiliateUserId: userId },
    orderBy: { createdAt: "desc" },
  });

  const baseUrl = getAppBaseUrl();
  return links.map((link) => ({
    ...link,
    targetType: link.targetType as AffiliateLinkDTO["targetType"],
    createdAt: link.createdAt.toISOString(),
    updatedAt: link.updatedAt.toISOString(),
    referralUrl: `${baseUrl}/ref/${link.affiliateCode}`,
  }));
}

export async function resolveAffiliateDestinationUrl(
  link: {
    targetType: string;
    targetId?: string | null;
    program?: { user?: { username: string } };
  },
  creatorUsername: string,
  baseUrl = getAppBaseUrl()
): Promise<string> {
  const u = link.program?.user?.username || creatorUsername;
  if (link.targetType === "PRODUCT" && link.targetId) {
    return `${baseUrl}/${u}?product=${link.targetId}`;
  }
  if (link.targetType === "SERVICE" && link.targetId) {
    return `${baseUrl}/${u}?service=${link.targetId}`;
  }
  return `${baseUrl}/${u}`;
}

export async function recordAffiliateClick(code: string): Promise<string | null> {
  const cleanCode = normalizeAffiliateCode(code);
  const link = await prisma.affiliateLink.findUnique({
    where: { affiliateCode: cleanCode },
    include: { program: { include: { user: { select: { username: true } } } } },
  });

  if (!link || !link.isActive || !link.program.isEnabled) {
    return null;
  }

  await prisma.affiliateLink.update({
    where: { id: link.id },
    data: { clicksCount: { increment: 1 } },
  });

  return resolveAffiliateDestinationUrl(link, link.program.user.username);
}
