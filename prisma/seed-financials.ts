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
        descriptionEn: p.descriptionEn,
        badgeAr: p.badgeAr,
        badgeEn: p.badgeEn,
        isPopular: p.isPopular,
        featuresJson: p.featuresJson,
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
  console.log(`✅ Ensured ${SUBSCRIPTION_PLANS_SEED.length} subscription plans (Free, Pro, Business).`);
}

/** Explicit maintenance helper to sync official Free/Pro/Business plan metadata, quotas, and USD base prices. */
export async function syncSubscriptionPlans(prisma: PrismaClient): Promise<void> {
  for (const p of SUBSCRIPTION_PLANS_SEED) {
    const plan = await prisma.subscriptionPlan.upsert({
      where: { slug: p.slug },
      update: {
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        descriptionAr: p.descriptionAr,
        descriptionEn: p.descriptionEn,
        badgeAr: p.badgeAr,
        badgeEn: p.badgeEn,
        isPopular: p.isPopular,
        featuresJson: p.featuresJson,
        isActive: p.isActive,
        sortOrder: p.sortOrder,
      },
      create: {
        slug: p.slug,
        nameAr: p.nameAr,
        nameEn: p.nameEn,
        descriptionAr: p.descriptionAr,
        descriptionEn: p.descriptionEn,
        badgeAr: p.badgeAr,
        badgeEn: p.badgeEn,
        isPopular: p.isPopular,
        featuresJson: p.featuresJson,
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
    if (p.slug !== "free" && typeof prisma.planPrice?.deleteMany === "function") {
      // Remove any spurious 0-amount prices on paid tiers that would block CurrencyConfig FX conversion.
      await prisma.planPrice.deleteMany({
        where: { planId: plan.id, amount: { lte: 0 } },
      });
    }
  }
  if (typeof prisma.subscriptionPlan?.findMany === "function") {
    await migrateLegacyPlansToThreeTiers(prisma);
  }
  console.log(`✅ Synced ${SUBSCRIPTION_PLANS_SEED.length} official plans & reconciled legacy rows.`);
}

/**
 * Idempotently cleans up `test-custom-domain-pro`, migrates `creator`/`agency` plans & coupons
 * to `pro`/`business`, and preserves archived plans only if historical records still reference them.
 */
export async function migrateLegacyPlansToThreeTiers(prisma: PrismaClient): Promise<void> {
  const canonicalPlans = await prisma.subscriptionPlan.findMany({
    where: { slug: { in: ["free", "pro", "business"] } },
    select: { id: true, slug: true },
  });
  const planBySlug = new Map(canonicalPlans.map((p) => [p.slug, p.id]));
  const proId = planBySlug.get("pro");
  const businessId = planBySlug.get("business");

  const testPlan = await prisma.subscriptionPlan.findUnique({
    where: { slug: "test-custom-domain-pro" },
    include: { _count: { select: { subscriptions: true } } },
  });
  if (testPlan) {
    await prisma.userSubscription.deleteMany({
      where: { planId: testPlan.id, userId: "domain-test-user-id" },
    });
    const remainingTestSubs = await prisma.userSubscription.count({ where: { planId: testPlan.id } });
    const invoiceCount = await prisma.financialInvoice.count({ where: { planId: testPlan.id } });
    if (remainingTestSubs === 0 && invoiceCount === 0) {
      await prisma.subscriptionPlan.delete({ where: { id: testPlan.id } });
    } else {
      await prisma.subscriptionPlan.update({ where: { id: testPlan.id }, data: { isActive: false } });
    }
  }

  const mappings: Array<{ legacySlug: string; targetId?: string }> = [
    { legacySlug: "creator", targetId: proId },
    { legacySlug: "agency", targetId: businessId },
  ];

  for (const { legacySlug, targetId } of mappings) {
    const legacy = await prisma.subscriptionPlan.findUnique({
      where: { slug: legacySlug },
      select: { id: true },
    });
    if (!legacy || !targetId) continue;

    await prisma.userSubscription.updateMany({
      where: { planId: legacy.id },
      data: { planId: targetId },
    });
    await prisma.financialInvoice.updateMany({
      where: { planId: legacy.id },
      data: { planId: targetId },
    });

    const remainingSubs = await prisma.userSubscription.count({ where: { planId: legacy.id } });
    if (remainingSubs === 0) {
      await prisma.subscriptionPlan.delete({ where: { id: legacy.id } });
    } else {
      await prisma.subscriptionPlan.update({ where: { id: legacy.id }, data: { isActive: false } });
    }
  }

  const coupons = await prisma.promotionCoupon.findMany({
    select: { id: true, applicablePlanSlugs: true },
  });
  for (const c of coupons) {
    const updatedSlugs = Array.from(
      new Set(
        c.applicablePlanSlugs.map((slug) => {
          if (slug === "creator") return "pro";
          if (slug === "agency") return "business";
          return slug;
        })
      )
    );
    if (JSON.stringify(updatedSlugs) !== JSON.stringify(c.applicablePlanSlugs)) {
      await prisma.promotionCoupon.update({
        where: { id: c.id },
        data: { applicablePlanSlugs: updatedSlugs },
      });
    }
  }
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
