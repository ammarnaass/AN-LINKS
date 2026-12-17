import { PRICING_PLANS } from "@/shared/constants/pricing-plans";
import {
  CurrencyOption,
  LiveSubscriptionPlan,
  computeSubscriptionPricingBreakdown,
  resolvePlanPriceAmount,
} from "../utils/pricing-calculator";
import type { AppliedCoupon } from "../utils/pricing-calculator";

/** Computes monthly/yearly subtotals and final checkout breakdown for a plan selection. */
export function resolveSubscriptionPricing(params: {
  planSlug: string;
  isYearly: boolean;
  livePlans: LiveSubscriptionPlan[];
  liveCurrencies: CurrencyOption[];
  selectedCurrencyCode: string;
  appliedCoupon: AppliedCoupon | null;
  vatRate: number;
}) {
  const { planSlug, isYearly, livePlans, liveCurrencies, selectedCurrencyCode, appliedCoupon, vatRate } = params;
  const activeCurrency = liveCurrencies.find((c) => c.code === selectedCurrencyCode) || liveCurrencies[0];
  const liveMatch = livePlans.find((p) => p.slug === planSlug);
  const prices = liveMatch?.prices?.length ? liveMatch.prices : PRICING_PLANS.find((p) => p.id === planSlug)?.prices;

  const monthlySubtotal = resolvePlanPriceAmount({ planSlug, prices, cycle: "MONTHLY", targetCurrency: activeCurrency.code, currencies: liveCurrencies });
  const yearlySubtotal = resolvePlanPriceAmount({ planSlug, prices, cycle: "YEARLY", targetCurrency: activeCurrency.code, currencies: liveCurrencies });
  const yearlyMonthlyEquiv = Math.round(yearlySubtotal / 12);
  const breakdown = computeSubscriptionPricingBreakdown({
    subtotal: isYearly ? yearlySubtotal : monthlySubtotal,
    coupon: appliedCoupon,
    vatRate,
    currency: activeCurrency.code,
  });

  return { activeCurrency, monthlySubtotal, yearlyMonthlyEquiv, breakdown };
}
