import { convertMoney, roundMoney } from "./money";
import { fetchLiveCheckoutCatalog } from "./pricing-catalog.client";
import {
  DEFAULT_CHECKOUT_CURRENCIES,
  FALLBACK_MONTHLY_USD,
  SUBSCRIPTION_VAT_RATE,
  type AppliedCoupon,
  type BillingCycle,
  type CurrencyOption,
  type LiveSubscriptionPlan,
  type PlanPriceEntry,
  type PricingBreakdown,
  type PublicGatewayOption,
} from "./pricing-calculator.types";

export type {
  AppliedCoupon,
  BillingCycle,
  CurrencyOption,
  LiveSubscriptionPlan,
  PlanPriceEntry,
  PricingBreakdown,
  PublicGatewayOption,
};
export { DEFAULT_CHECKOUT_CURRENCIES, SUBSCRIPTION_VAT_RATE, fetchLiveCheckoutCatalog };

export function roundCurrency(
  value: number,
  currencyCode = "USD",
  decimalsOverride?: number | null
): number {
  return roundMoney(value, currencyCode, decimalsOverride);
}

/** Resolves a plan subtotal from PlanPrice[] matching backend resolveSubscriptionSubtotal. */
export function resolvePlanPriceAmount(opts: {
  planSlug: string;
  prices?: PlanPriceEntry[];
  cycle: BillingCycle;
  targetCurrency: string;
  currencies: CurrencyOption[];
}): number {
  const target = opts.targetCurrency.trim().toUpperCase();
  const cycleUpper = opts.cycle.toUpperCase();
  const activePrices = (opts.prices || []).filter((p) => p.isActive !== false);
  const targetOpt = opts.currencies.find((c) => c.code.toUpperCase() === target);

  const exact = activePrices.find(
    (p) => p.currency.toUpperCase() === target && p.billingCycle.toUpperCase() === cycleUpper
  );
  if (exact) return roundMoney(exact.amount, target, targetOpt?.decimals);

  const rateMap: Record<string, number> = { USD: 1 };
  for (const c of opts.currencies) {
    if (c.rate > 0) rateMap[c.code.toUpperCase()] = c.rate;
  }

  const fallbackEntry =
    activePrices.find(
      (p) => p.currency.toUpperCase() === "USD" && p.billingCycle.toUpperCase() === cycleUpper
    ) || activePrices.find((p) => p.billingCycle.toUpperCase() === cycleUpper);

  if (fallbackEntry) {
    return convertMoney({
      amount: fallbackEntry.amount,
      fromCurrency: fallbackEntry.currency.toUpperCase(),
      toCurrency: target,
      rates: rateMap,
    });
  }

  const normalizedSlug = opts.planSlug.toLowerCase();
  if (!(normalizedSlug in FALLBACK_MONTHLY_USD)) {
    console.warn(`[pricing-calculator] Missing PlanPrice row and unknown fallback slug: ${opts.planSlug}`);
  }
  const baseUsd = FALLBACK_MONTHLY_USD[normalizedSlug] ?? 14;
  const mult = cycleUpper === "YEARLY" ? 10 : 1;
  return convertMoney({
    amount: baseUsd * mult,
    fromCurrency: "USD",
    toCurrency: target,
    rates: rateMap,
  });
}

/** Computes post-discount subtotal, 15% VAT, and final total matching backend checkout. */
export function computeSubscriptionPricingBreakdown(opts: {
  subtotal: number;
  coupon?: AppliedCoupon | null;
  vatRate?: number;
  currency?: string;
}): PricingBreakdown {
  const curr = opts.currency || "USD";
  const subtotal = roundMoney(Math.max(0, opts.subtotal), curr);
  let discountAmount = 0;
  if (opts.coupon && opts.coupon.discountValue > 0) {
    discountAmount =
      opts.coupon.discountType === "PERCENTAGE"
        ? roundMoney((subtotal * opts.coupon.discountValue) / 100, curr)
        : roundMoney(Math.min(opts.coupon.discountValue, subtotal), curr);
  }
  const discountedSubtotal = roundMoney(Math.max(0, subtotal - discountAmount), curr);
  const vatRate = opts.vatRate ?? SUBSCRIPTION_VAT_RATE;
  const vatAmount = roundMoney(discountedSubtotal * vatRate, curr);
  const totalWithVat = roundMoney(discountedSubtotal + vatAmount, curr);
  return { subtotal, discountAmount, discountedSubtotal, vatRate, vatAmount, totalWithVat };
}
