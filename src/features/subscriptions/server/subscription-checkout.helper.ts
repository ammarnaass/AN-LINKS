import crypto from "node:crypto";
import { prisma } from "@/shared/db";
import { BASELINE_RATES_TO_USD, roundMoney } from "@/shared/lib/money";
export {
  checkCouponEligibility,
  resolveSubscriptionCouponDiscount,
  type CouponEligibilityInput,
} from "./subscription-coupon.helper";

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
  pro: 14,
  business: 39,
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
    const normalizedSlug = opts.planSlug.toLowerCase();
    if (!(normalizedSlug in FALLBACK_USD_MAP)) {
      console.warn(`[subscription-checkout] Missing PlanPrice row and unknown fallback slug: ${opts.planSlug}`);
    }
    const baseUsd = FALLBACK_USD_MAP[normalizedSlug] ?? 14;
    const mult = opts.cycle === "YEARLY" ? 10 : 1;
    return roundMoney(baseUsd * mult * opts.usdToTarget, targetCurrency);
  }

  const srcCurrency = matchedPrice.currency.toUpperCase();
  if (srcCurrency === targetCurrency) {
    return roundMoney(matchedPrice.amount, targetCurrency);
  }

  let srcRate = 1;
  if (srcCurrency !== "USD") {
    const srcCfg = await prisma.currencyConfig.findUnique({
      where: { code: srcCurrency },
    });
    srcRate =
      srcCfg?.exchangeRateToUSD && srcCfg.exchangeRateToUSD > 0
        ? srcCfg.exchangeRateToUSD
        : (BASELINE_RATES_TO_USD[srcCurrency] ?? 1);
  }
  const usdVal = srcCurrency === "USD" ? matchedPrice.amount : matchedPrice.amount / srcRate;
  return roundMoney(usdVal * opts.usdToTarget, targetCurrency);
}
