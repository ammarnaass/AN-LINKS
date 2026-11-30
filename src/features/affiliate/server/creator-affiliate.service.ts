import { prisma } from "@/shared/db";
import { notifyNewAffiliateCommission } from "@/features/notifications/server/web-push.service";
import {
  CreatorAffiliateProgramDTO,
  AffiliateLinkDTO,
  CreateAffiliateLinkInput,
  AffiliateConversionDTO,
} from "../types/creator-affiliate.types";

export function getAppBaseUrl(): string {
  return (process.env.NEXTAUTH_URL || process.env.NEXT_PUBLIC_APP_URL || "https://anlinks.dev").replace(/\/$/, "");
}

export function normalizeAffiliateCode(code: string): string {
  return code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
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
    targetType: created.targetType as any,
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
    targetType: link.targetType as any,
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

export async function recordAffiliateConversionIfAttributed(params: {
  orderId?: string;
  bookingId?: string;
  creatorId: string;
  grossAmount: number;
  currency?: string;
  refCode?: string | null;
  buyerEmail?: string;
}): Promise<AffiliateConversionDTO | null> {
  if (!params.refCode) return null;
  const cleanCode = normalizeAffiliateCode(params.refCode);

  const link = await prisma.affiliateLink.findUnique({
    where: { affiliateCode: cleanCode },
    include: { program: true },
  });

  if (!link || !link.isActive || !link.program.isEnabled) return null;
  if (link.program.userId !== params.creatorId) return null; // Different creator

  // Self-referral guard (creator ID and matching affiliate buyer email)
  if (!link.program.allowSelfReferrals && link.affiliateUserId === params.creatorId) {
    return null;
  }
  if (!link.program.allowSelfReferrals && params.buyerEmail && typeof prisma.user?.findUnique === "function") {
    const affUser = await prisma.user.findUnique({
      where: { id: link.affiliateUserId },
      select: { email: true },
    });
    if (affUser?.email && affUser.email.trim().toLowerCase() === params.buyerEmail.trim().toLowerCase()) {
      return null;
    }
  }

  const sourceRef = params.orderId || params.bookingId || link.id;
  const rawRate = link.customRate ?? link.program.defaultCommissionRate;
  const commissionRate = Math.max(0, Math.min(90, Number(rawRate) || 0));
  const commissionAmount = Math.round((params.grossAmount * (commissionRate / 100)) * 100) / 100;
  const currency = (params.currency || "SAR").toUpperCase();

  try {
    const [conversion] = await prisma.$transaction([
      prisma.affiliateConversion.create({
        data: {
          linkId: link.id,
          orderId: params.orderId || null,
          bookingId: params.bookingId || null,
          grossAmount: params.grossAmount,
          commissionRate,
          commissionAmount,
          currency,
          status: "APPROVED",
        },
      }),
      prisma.affiliateLink.update({
        where: { id: link.id },
        data: {
          conversionsCount: { increment: 1 },
          totalEarnedSar: { increment: commissionAmount },
        },
      }),
      prisma.creatorLedgerEntry.create({
        data: {
          userId: link.affiliateUserId,
          type: "CREDIT",
          sourceType: "CREATOR_AFFILIATE_CREDIT",
          sourceId: sourceRef,
          amount: commissionAmount,
          currency,
          description: `عمولة تسويق بالعمولة (كود ${link.affiliateCode})`,
          idempotencyKey: `aff_comm_${link.id}_${sourceRef}`,
        },
      }),
      prisma.creatorLedgerEntry.create({
        data: {
          userId: params.creatorId,
          type: "DEBIT",
          sourceType: "AFFILIATE_COMMISSION_DEDUCTION",
          sourceId: sourceRef,
          amount: commissionAmount,
          currency,
          description: `استقطاع عمولة مسوق بالعمولة (كود ${link.affiliateCode})`,
          idempotencyKey: `aff_debit_${link.id}_${sourceRef}`,
        },
      }),
    ]);

    void notifyNewAffiliateCommission(link.affiliateUserId, {
      amount: commissionAmount,
      linkCode: link.affiliateCode,
    }).catch(() => { });

    return {
      ...conversion,
      createdAt: conversion.createdAt.toISOString(),
      status: conversion.status as any,
    };
  } catch {
    // Unique constraint on [linkId, orderId] avoids duplicate attribution on retries
    return null;
  }
}
