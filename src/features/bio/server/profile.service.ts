import { prisma } from "@/shared/db";
import { hasValidSubscriptionPeriod, getCreatorQuotaEntitlements } from "@/features/subscriptions/server";
import { isLinkWithinSchedule } from "../utils/link-schedule";
import {
  generateProfileMetadata,
  filterActiveLinks,
} from "../utils/profile-metadata.utils";

export { generateProfileMetadata, filterActiveLinks };

export async function getPublicProfileData(username: string) {
  const cleanUsername = username.toLowerCase().trim();

  const user = await prisma.user.findUnique({
    where: { username: cleanUsername },
    include: {
      profile: true,
      links: {
        where: { isActive: true, isArchived: false },
        orderBy: [{ isPinned: "desc" }, { position: "asc" }],
      },
      socials: {
        orderBy: { position: "asc" },
      },
    },
  });

  if (!user || user.isSuspended || user.isDeleted || !user.profile || !user.profile.isPublished) {
    return null;
  }

  const now = new Date();
  const visibleLinks = user.links
    .filter((l) => isLinkWithinSchedule(l, now))
    .map((l) => ({
      id: l.id,
      title: l.title,
      url: l.pinCode ? "" : l.url,
      type: l.type,
      isActive: l.isActive,
      isPinned: Boolean(l.isPinned),
      position: l.position,
      icon: l.icon,
      thumbnailUrl: l.thumbnailUrl,
      customBgColor: l.customBgColor,
      customTextColor: l.customTextColor,
      customBorderColor: l.customBorderColor,
      customShadow: l.customShadow,
      bentoSpan: (l as { bentoSpan?: string | null }).bentoSpan || "1x1",
      hasPin: Boolean(l.pinCode),
      isSensitive: Boolean(l.isSensitive),
    }));

  const [rawProducts, services, rawGateways, subscription] = await Promise.all([
    prisma.digitalProduct.findMany({
      where: { creatorId: user.id, isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        price: true,
        currency: true,
        productType: true,
        salesCount: true,
        isOrderBumpActive: true,
        orderBumpProductId: true,
        bumpPrice: true,
        bumpHeadline: true,
        bumpDescription: true,
        isScarcityActive: true,
        flashSalePrice: true,
        flashSaleEndsAt: true,
        stockLimit: true,
        pppEnabled: true,
      },
    }),
    prisma.consultationService.findMany({
      where: { creatorId: user.id, isActive: true },
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        title: true,
        description: true,
        durationMinutes: true,
        price: true,
        currency: true,
        meetingType: true,
        bufferMinutes: true,
        intakePrompt: true,
        isActive: true,
      },
    }),
    typeof prisma.paymentGateway?.findMany === "function"
      ? prisma.paymentGateway.findMany({
          where: {
            isEnabled: true,
            ...(process.env.NODE_ENV === "production" && process.env.ALLOW_SANDBOX_CHECKOUT !== "true"
              ? { isTestMode: false }
              : {}),
          },
          orderBy: { sortOrder: "asc" },
          select: {
            code: true,
            nameAr: true,
            nameEn: true,
            isTestMode: true,
            supportedCurrencies: true,
          },
        })
      : Promise.resolve([]),
    typeof prisma.userSubscription?.findUnique === "function"
      ? prisma.userSubscription.findUnique({
          where: { userId: user.id },
          include: { plan: { include: { quotas: true } } },
        })
      : Promise.resolve(null),
  ]);

  const isSubValid = hasValidSubscriptionPeriod(subscription);
  const allowRemoveBranding = Boolean(isSubValid && subscription?.plan?.quotas?.allowRemoveBranding);
  const allowAiCopilot = Boolean(
    user.role === "ADMIN" || (isSubValid && subscription?.plan?.quotas?.allowAiCopilot)
  );

  const productTitleById = new Map(rawProducts.map((p) => [p.id, p.title]));
  const products = rawProducts.map((p) => ({
    ...p,
    flashSaleEndsAt: p.flashSaleEndsAt ? p.flashSaleEndsAt.toISOString() : null,
    bumpProductTitle: p.orderBumpProductId ? (productTitleById.get(p.orderBumpProductId) ?? null) : null,
  }));

  return {
    user: {
      id: user.id,
      username: user.username,
    },
    profile: user.profile,
    links: visibleLinks,
    socials: user.socials,
    products,
    services,
    storeGateways: rawGateways || [],
    allowRemoveBranding,
    allowAiCopilot,
  };
}

export async function getPublicProfileByDomain(domain: string) {
  const cleanDomain = domain.toLowerCase().trim();

  const profile = await prisma.profile.findFirst({
    where: {
      customDomain: cleanDomain,
      domainVerified: true,
      isPublished: true,
      user: { isSuspended: false, isDeleted: false },
    },
    include: {
      user: {
        select: {
          id: true,
          username: true,
          role: true,
        },
      },
    },
  });

  if (!profile || !profile.user) {
    return null;
  }

  if (profile.user.id && profile.user.role !== "ADMIN" && typeof prisma.userSubscription?.findUnique === "function") {
    const quotas = await getCreatorQuotaEntitlements(profile.user.id);
    if (!quotas.allowCustomDomain) {
      return null;
    }
  }

  return getPublicProfileData(profile.user.username);
}


