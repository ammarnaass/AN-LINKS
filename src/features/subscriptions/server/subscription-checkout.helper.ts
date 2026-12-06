import crypto from "node:crypto";
import { prisma } from "@/shared/db";

/** Generates a cryptographically random clientReferenceId for subscription checkout invoices. */
export function buildSubscriptionClientReferenceId(gatewayCode: string): string {
  const safeCode = gatewayCode.trim().toLowerCase().replace(/[^a-z0-9_-]/g, "") || "gw";
  return `tx_${safeCode}_${crypto.randomUUID()}`;
}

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

export interface CouponEligibilityInput {
  coupon: {
    code: string;
    isActive: boolean;
    discountType: string;
    discountValue: number;
    maxUses?: number | null;
    usedCount?: number | null;
    maxUsesPerUser?: number | null;
    validFrom?: Date | string | null;
    validUntil?: Date | string | null;
    applicablePlanSlugs?: string[] | null;
  } | null;
  userId?: string | null;
  planSlug?: string | null;
  now: Date;
}

/** Validates coupon active window, plan eligibility, global holds, and per-user holds. */
export async function checkCouponEligibility(
  opts: CouponEligibilityInput
): Promise<{ valid: true } | { valid: false; error: string }> {
  const { coupon, userId, planSlug, now } = opts;
  if (!coupon) return { valid: false, error: "الكوبون غير موجود أو غير صالح" };
  if (!coupon.isActive) return { valid: false, error: "هذا الكوبون غير فعال حالياً" };
  if (coupon.validFrom && new Date(coupon.validFrom) > now) {
    return { valid: false, error: "هذا الكوبون لم يبدأ العمل به بعد" };
  }
  if (coupon.validUntil && new Date(coupon.validUntil) < now) {
    return { valid: false, error: "انتهت فترة صلاحية هذا الكوبون" };
  }

  const fiClient = prisma.financialInvoice as unknown as { count?: (args: unknown) => Promise<number> };
  const pendingCutoff = new Date(now.getTime() - 15 * 60 * 1000);
  const usedCount = Number(coupon.usedCount ?? 0);

  if (userId) {
    const userUses =
      typeof fiClient?.count === "function"
        ? Number(
            await fiClient.count({
              where: {
                userId,
                couponCode: coupon.code,
                OR: [{ status: "PAID" }, { status: "PENDING", createdAt: { gte: pendingCutoff } }],
              },
            })
          ) || 0
        : typeof prisma.userSubscription?.count === "function"
          ? Number(await prisma.userSubscription.count({ where: { userId, couponCode: coupon.code } })) || 0
          : 0;
    if (userUses >= (coupon.maxUsesPerUser || 1)) {
      return { valid: false, error: "تم بلوغ الحد الأقصى لاستخدام هذا الكوبون لحسابك" };
    }
  }

  if (coupon.maxUses !== null && coupon.maxUses !== undefined) {
    const pendingGlobalUses =
      typeof fiClient?.count === "function"
        ? Number(
            await fiClient.count({
              where: { couponCode: coupon.code, status: "PENDING", createdAt: { gte: pendingCutoff } },
            })
          ) || 0
        : 0;
    if (usedCount + pendingGlobalUses >= coupon.maxUses) {
      return { valid: false, error: "تم استنفاد الحد الأقصى لاستخدام هذا الكوبون" };
    }
  }

  if (planSlug) {
    const allowedPlans = coupon.applicablePlanSlugs;
    const isPlanAllowed =
      !allowedPlans ||
      allowedPlans.length === 0 ||
      allowedPlans.some((s) => s.trim().toLowerCase() === planSlug.trim().toLowerCase());
    if (!isPlanAllowed) {
      return { valid: false, error: "هذا الكوبون غير متاح للباقة المحددة" };
    }
  }

  return { valid: true };
}

/** Validates a promotion coupon for the user/plan and computes the rounded discount amount. */
export async function resolveSubscriptionCouponDiscount(opts: {
  couponCode?: string | null;
  userId: string;
  planSlug: string;
  amountSubtotal: number;
  now: Date;
}): Promise<{ discountAmount: number; validCouponCode?: string; error?: string }> {
  if (!opts.couponCode || typeof opts.couponCode !== "string" || !opts.couponCode.trim()) {
    return { discountAmount: 0 };
  }

  const code = opts.couponCode.trim().toUpperCase();
  const coupon = await prisma.promotionCoupon.findUnique({ where: { code } });
  const check = await checkCouponEligibility({
    coupon,
    userId: opts.userId,
    planSlug: opts.planSlug,
    now: opts.now,
  });

  if (!check.valid || !coupon) {
    return { discountAmount: 0, error: check.valid ? "الكوبون غير صالح" : check.error };
  }

  const rawDiscount =
    coupon.discountType === "PERCENTAGE"
      ? (opts.amountSubtotal * coupon.discountValue) / 100
      : Math.min(coupon.discountValue, opts.amountSubtotal);
  return {
    discountAmount: Math.round(rawDiscount * 100) / 100,
    validCouponCode: code,
  };
}
