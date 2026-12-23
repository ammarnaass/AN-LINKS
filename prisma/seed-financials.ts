import { PrismaClient } from "@prisma/client";
import { CURRENCIES_SEED, PAYMENT_GATEWAYS_SEED } from "./data/financials-gateways-currencies.ts";
import { LAUNCH_COUPON_SEED, SUBSCRIPTION_PLANS_SEED } from "./data/financials-plans.ts";

/**
 * Seeds operational financial catalog records safely and idempotently.
 * Uses `update: {}` so live admin edits (FX rates, prices, enabled flags, secrets)
 * are never overwritten on subsequent seed runs.
 */
export async function seedFinancials(prisma: PrismaClient): Promise<void> {
  console.log("💳 Seeding Financial Catalog (Gateways, Currencies, Plans, Quotas)...");

  for (const gw of PAYMENT_GATEWAYS_SEED) {
    await prisma.paymentGateway.upsert({
      where: { code: gw.code },
      update: {},
      create: gw,
    });
  }
  console.log(`✅ Ensured ${PAYMENT_GATEWAYS_SEED.length} payment gateway catalog entries (disabled until configured).`);

  for (const cur of CURRENCIES_SEED) {
    await prisma.currencyConfig.upsert({
      where: { code: cur.code },
      update: {},
      create: cur,
    });
  }
  console.log(`✅ Ensured ${CURRENCIES_SEED.length} currency configurations.`);

  for (const p of SUBSCRIPTION_PLANS_SEED) {
    const plan = await prisma.subscriptionPlan.upsert({
      where: { slug: p.slug },
      update: {},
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
      update: {},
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
        update: {},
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
  console.log(`✅ Ensured ${SUBSCRIPTION_PLANS_SEED.length} subscription plans with quotas & localized pricing.`);
}

/** Explicit maintenance helper to sync plan metadata, quotas, and prices from seed definitions. */
export async function syncSubscriptionPlans(prisma: PrismaClient): Promise<void> {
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
  console.log(`✅ Synced ${SUBSCRIPTION_PLANS_SEED.length} subscription plans with quotas & localized pricing.`);
}

/** Optional demo promo coupon seeded ONLY via `prisma/seed-demo.ts` (never in production bootstrap). */
export async function seedDemoCoupon(prisma: PrismaClient): Promise<void> {
  await prisma.promotionCoupon.upsert({
    where: { code: LAUNCH_COUPON_SEED.code },
    update: {},
    create: LAUNCH_COUPON_SEED,
  });
  console.log("✅ Seeded demo promotional coupon: LAUNCH50.");
}
