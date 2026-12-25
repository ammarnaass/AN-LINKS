import { prisma } from "@/shared/db";

export async function fetchPublicStoreCatalog(userId: string) {
  return Promise.all([
    prisma.digitalProduct.findMany({
      where: { creatorId: userId, isActive: true },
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
      where: { creatorId: userId, isActive: true },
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
          where: { userId },
          include: { plan: { include: { quotas: true } } },
        })
      : Promise.resolve(null),
  ]);
}
