import { prisma } from "@/shared/db";

export type NormalizedBillingCycle = "MONTHLY" | "YEARLY" | "LIFETIME";

/** Error raised when a requested billing cycle is not configured for a subscription plan. */
export class UnavailableBillingCycleError extends Error {
  constructor(message = "خطة الدفع مدى الحياة غير متاحة لهذه الباقة") {
    super(message);
    this.name = "UnavailableBillingCycleError";
  }
}

const FALLBACK_USD_MAP: Record<string, number> = {
  free: 0,
  creator: 8,
  pro: 14,
  agency: 39,
};

/** Normalizes any subscription billing cycle string to MONTHLY, YEARLY, or LIFETIME. */
export function normalizeBillingCycle(raw?: string | null): NormalizedBillingCycle {
  const upper = String(raw || "MONTHLY").trim().toUpperCase();
  if (upper === "YEARLY" || upper === "LIFETIME") return upper;
  return "MONTHLY";
}

/** Computes the non-null subscription period end date for the given billing cycle. */
export function computeSubscriptionPeriodEnd(
  now: Date,
  billingCycle: NormalizedBillingCycle
): Date {
  const periodEnd = new Date(now);
  if (billingCycle === "LIFETIME") {
    periodEnd.setFullYear(periodEnd.getFullYear() + 100);
  } else if (billingCycle === "YEARLY") {
    periodEnd.setDate(periodEnd.getDate() + 365);
  } else {
    periodEnd.setDate(periodEnd.getDate() + 30);
  }
  return periodEnd;
}

/** Determines whether a sandbox subscription checkout is blocked or should activate immediately. */
export function resolveSubscriptionSandboxDecision(opts: {
  liveCheckoutUrl?: string;
  isTestMode?: boolean | null;
  amountTotal: number;
  nodeEnv?: string;
  allowSandboxCheckout?: string;
}) {
  const nodeEnv = opts.nodeEnv ?? process.env.NODE_ENV;
  const allowSandboxEnv = opts.allowSandboxCheckout ?? process.env.ALLOW_SANDBOX_CHECKOUT;
  const sandboxAllowed = nodeEnv !== "production" || allowSandboxEnv === "true";
  const isSandboxTestGateway = opts.isTestMode === true;

  if (!opts.liveCheckoutUrl && isSandboxTestGateway && !sandboxAllowed) {
    return { blocked: true, shouldInstantActivate: false };
  }

  const shouldInstantActivate =
    !opts.liveCheckoutUrl &&
    (opts.amountTotal === 0 || (isSandboxTestGateway && sandboxAllowed));

  return { blocked: false, shouldInstantActivate };
}

interface PlanPriceEntry {
  currency: string;
  billingCycle: string;
  amount: number;
  isActive?: boolean | null;
}

/** Resolves the subtotal in the requested currency for a subscription plan and cycle. */
export async function resolveSubscriptionSubtotal(opts: {
  planSlug: string;
  prices?: PlanPriceEntry[];
  cycle: NormalizedBillingCycle;
  currency: string;
  usdToTarget: number;
}): Promise<number> {
  const targetCurrency = opts.currency.trim().toUpperCase();
  const activePrices = (opts.prices || []).filter((p) => p.isActive !== false);
  const matchedPrice =
    activePrices.find(
      (p) =>
        p.currency.toUpperCase() === targetCurrency &&
        p.billingCycle.toUpperCase() === opts.cycle
    ) ||
    activePrices.find(
      (p) =>
        p.currency.toUpperCase() === "USD" &&
        p.billingCycle.toUpperCase() === opts.cycle
    ) ||
    activePrices.find(
      (p) => p.billingCycle.toUpperCase() === opts.cycle
    );

  if (!matchedPrice) {
    if (opts.cycle === "LIFETIME") {
      throw new UnavailableBillingCycleError("خطة الدفع مدى الحياة غير متاحة لهذه الباقة");
    }
    const baseUsd = FALLBACK_USD_MAP[opts.planSlug.toLowerCase()] ?? 14;
    const mult = opts.cycle === "YEARLY" ? 10 : 1;
    return Math.round(baseUsd * mult * opts.usdToTarget * 100) / 100;
  }

  const srcCurrency = matchedPrice.currency.toUpperCase();
  if (srcCurrency === targetCurrency) {
    return matchedPrice.amount;
  }

  let srcRate = 1;
  if (srcCurrency !== "USD") {
    const srcCfg = await prisma.currencyConfig.findUnique({
      where: { code: srcCurrency },
    });
    srcRate =
      srcCfg?.exchangeRateToUSD && srcCfg.exchangeRateToUSD > 0 ? srcCfg.exchangeRateToUSD : 3.7508;
  }
  const usdVal = srcCurrency === "USD" ? matchedPrice.amount : matchedPrice.amount / srcRate;
  return Math.round(usdVal * opts.usdToTarget * 100) / 100;
}

/** Validates a promotion coupon for the user/plan and computes the rounded discount amount. */
export async function resolveSubscriptionCouponDiscount(opts: {
  couponCode?: string | null;
  userId: string;
  planSlug: string;
  amountSubtotal: number;
  now: Date;
}): Promise<{ discountAmount: number; validCouponCode?: string }> {
  if (!opts.couponCode || typeof opts.couponCode !== "string" || !opts.couponCode.trim()) {
    return { discountAmount: 0 };
  }

  const code = opts.couponCode.trim().toUpperCase();
  const coupon = await prisma.promotionCoupon.findUnique({ where: { code } });
  if (!coupon || !coupon.isActive) return { discountAmount: 0 };

  const fiClient = prisma.financialInvoice as unknown as {
    count?: (args: unknown) => Promise<number>;
  };
  const pendingCutoff = new Date(opts.now.getTime() - 15 * 60 * 1000);
  const userUses =
    typeof fiClient?.count === "function"
      ? Number(
          await fiClient.count({
            where: {
              userId: opts.userId,
              couponCode: code,
              OR: [
                { status: "PAID" },
                { status: "PENDING", createdAt: { gte: pendingCutoff } },
              ],
            },
          })
        ) || 0
      : typeof prisma.userSubscription?.count === "function"
        ? Number(await prisma.userSubscription.count({ where: { userId: opts.userId, couponCode: code } })) || 0
        : 0;

  const pendingGlobalUses =
    typeof coupon.maxUses === "number" && typeof fiClient?.count === "function"
      ? Number(
          await fiClient.count({
            where: {
              couponCode: code,
              status: "PENDING",
              createdAt: { gte: pendingCutoff },
            },
          })
        ) || 0
      : 0;

  if (
    (coupon.validFrom && new Date(coupon.validFrom) > opts.now) ||
    (coupon.validUntil && new Date(coupon.validUntil) < opts.now) ||
    (coupon.maxUses !== null && coupon.maxUses !== undefined && coupon.usedCount + pendingGlobalUses >= coupon.maxUses) ||
    userUses >= (coupon.maxUsesPerUser || 1)
  ) {
    return { discountAmount: 0 };
  }

  const allowedPlans = coupon.applicablePlanSlugs;
  const isPlanAllowed =
    !allowedPlans ||
    allowedPlans.length === 0 ||
    allowedPlans.some((s) => s.trim().toLowerCase() === opts.planSlug.trim().toLowerCase());
  if (!isPlanAllowed) return { discountAmount: 0 };

  const rawDiscount =
    coupon.discountType === "PERCENTAGE"
      ? (opts.amountSubtotal * coupon.discountValue) / 100
      : Math.min(coupon.discountValue, opts.amountSubtotal);
  return {
    discountAmount: Math.round(rawDiscount * 100) / 100,
    validCouponCode: code,
  };
}
