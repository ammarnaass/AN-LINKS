import { PrismaClient } from "@prisma/client";
import { CURRENCIES_SEED, PAYMENT_GATEWAYS_SEED } from "./data/financials-gateways-currencies.ts";
import { LAUNCH_COUPON_SEED, SUBSCRIPTION_PLANS_SEED } from "./data/financials-plans.ts";

export async function seedFinancials(prisma: PrismaClient): Promise<void> {
  console.log("💳 Seeding Financial Management Data (Gateways, Currencies, Plans, Quotas)...");

  for (const gw of PAYMENT_GATEWAYS_SEED) {
    await prisma.paymentGateway.upsert({
      where: { code: gw.code },
      update: {
        nameAr: gw.nameAr,
        nameEn: gw.nameEn,
        category: gw.category,
        feePercentage: gw.feePercentage,
        feeFixed: gw.feeFixed,
        feeFixedCurrency: gw.feeFixedCurrency,
        supportedCurrencies: gw.supportedCurrencies,
        sortOrder: gw.sortOrder,
      },
      create: gw,
    });
  }
  console.log(`✅ Seeded ${PAYMENT_GATEWAYS_SEED.length} payment gateways.`);

  for (const cur of CURRENCIES_SEED) {
    await prisma.currencyConfig.upsert({
      where: { code: cur.code },
      update: {
        nameAr: cur.nameAr,
        nameEn: cur.nameEn,
        symbol: cur.symbol,
        symbolEn: cur.symbolEn,
        decimals: cur.decimals,
        exchangeRateToUSD: cur.exchangeRateToUSD,
        isBaseCurrency: cur.isBaseCurrency,
        isActive: cur.isActive,
        isRateLocked: cur.isRateLocked,
        fxRateSource: cur.fxRateSource,
        autoDetectCountries: cur.autoDetectCountries,
      },
      create: cur,
    });
  }
  console.log(`✅ Seeded ${CURRENCIES_SEED.length} currency configurations.`);

  for (const p of SUBSCRIPTION_PLANS_SEED) {
    const plan = await prisma.subscriptionPlan.upsert({
      where: { slug: p.slug },
      update: {
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        descriptionAr: p.descriptionAr,
        badgeAr: p.badgeAr,
        isActive: p.isActive,
        sortOrder: p.sortOrder,
      },
      create: {
        slug: p.slug,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        descriptionAr: p.descriptionAr,
        badgeAr: p.badgeAr,
        isActive: p.isActive,
        sortOrder: p.sortOrder,
      },
    });

    await prisma.planQuota.upsert({
      where: { planId: plan.id },
      update: p.quotas,
      create: { planId: plan.id, ...p.quotas },
    });

    for (const pr of p.prices) {
      await prisma.planPrice.upsert({
        where: {
          planId_currency_billingCycle: {
            planId: plan.id,
            currency: pr.currency,
            billingCycle: pr.billingCycle,
          },
        },
        update: { amount: pr.amount, originalAmount: pr.originalAmount, isActive: true },
        create: {
          planId: plan.id,
          currency: pr.currency,
          billingCycle: pr.billingCycle,
          amount: pr.amount,
          originalAmount: pr.originalAmount,
          isActive: true,
        },
      });
    }
  }
  console.log(`✅ Seeded ${SUBSCRIPTION_PLANS_SEED.length} subscription plans with quotas & localized pricing.`);

  await prisma.promotionCoupon.upsert({
    where: { code: LAUNCH_COUPON_SEED.code },
    update: {
      discountType: LAUNCH_COUPON_SEED.discountType,
      discountValue: LAUNCH_COUPON_SEED.discountValue,
      maxUses: LAUNCH_COUPON_SEED.maxUses,
      maxUsesPerUser: LAUNCH_COUPON_SEED.maxUsesPerUser,
      isActive: LAUNCH_COUPON_SEED.isActive,
      applicablePlanSlugs: LAUNCH_COUPON_SEED.applicablePlanSlugs,
    },
    create: LAUNCH_COUPON_SEED,
  });
  console.log("✅ Seeded promotional coupon: LAUNCH50 (50% OFF).");
}
