import { PricingPlan } from "../types/pricing.types";
import { getDictionary, type Locale } from "@/shared/i18n";
import { roundMoney } from "@/shared/lib/money";
import {
  DEFAULT_CHECKOUT_CURRENCIES,
  PlanPriceEntry,
  resolvePlanPriceAmount,
} from "@/shared/lib/pricing-calculator";

export function calculatePrice(
  plan: PricingPlan,
  isYearly: boolean,
  currencyCode = "USD",
  livePrices?: PlanPriceEntry[]
): number {
  const normalizedCurrency = currencyCode.trim().toUpperCase();
  const prices = livePrices?.length ? livePrices : plan.prices;
  if (normalizedCurrency === "USD" && !livePrices?.length) {
    return isYearly ? plan.priceYearly : plan.priceMonthly;
  }
  const amount = resolvePlanPriceAmount({
    planSlug: plan.id,
    prices,
    cycle: isYearly ? "YEARLY" : "MONTHLY",
    targetCurrency: normalizedCurrency,
    currencies: DEFAULT_CHECKOUT_CURRENCIES,
  });
  return isYearly ? roundMoney(amount / 12, normalizedCurrency) : amount;
}

/** Resolves localized plan copy, price, formatted yearly total, and currency labels for PricingCard. */
export function resolvePricingCardDisplay(params: {
  plan: PricingPlan;
  isYearly: boolean;
  locale: Locale;
  currencyCode?: string;
  currencySymbol?: string;
  livePrices?: PlanPriceEntry[];
}) {
  const { plan, isYearly, locale, currencyCode, currencySymbol, livePrices } = params;
  const dictPlans = getDictionary(locale).pricingPage.plans as Record<
    string,
    { name: string; tag: string; description: string; ctaText: string; features: string[] }
  >;
  const localizedPlan = locale === "ar" ? null : dictPlans[plan.id];
  const effectiveCurrency = currencyCode || (locale === "ar" ? "SAR" : "USD");
  const effectiveSymbol =
    currencySymbol || (effectiveCurrency === "SAR" ? (locale === "ar" ? "ر.س" : "SAR") : "$");
  const price = calculatePrice(plan, isYearly, effectiveCurrency, livePrices);
  const yearlyTotal = isYearly
    ? resolvePlanPriceAmount({
        planSlug: plan.id,
        prices: livePrices?.length ? livePrices : plan.prices,
        cycle: "YEARLY",
        targetCurrency: effectiveCurrency,
        currencies: DEFAULT_CHECKOUT_CURRENCIES,
      })
    : 0;

  return {
    displayName: localizedPlan?.name || plan.name,
    displayTag: localizedPlan?.tag || plan.tag,
    displayDesc: localizedPlan?.description || plan.description,
    displayFeatures: localizedPlan?.features || plan.features,
    displayCtaGuest: localizedPlan?.ctaText || plan.ctaText,
    effectiveSymbol,
    price,
    formattedYearly: effectiveSymbol === "$" ? `$${yearlyTotal}` : `${yearlyTotal} ${effectiveSymbol}`,
  };
}
