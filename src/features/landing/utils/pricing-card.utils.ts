import { PricingPlan } from "../types/pricing.types";
import { calculatePrice } from "../constants/pricing-plans";
import { getDictionary, type Locale } from "@/shared/i18n";
import {
  DEFAULT_CHECKOUT_CURRENCIES,
  PlanPriceEntry,
  resolvePlanPriceAmount,
} from "@/shared/lib/pricing-calculator";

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
