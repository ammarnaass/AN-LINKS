import { Locale } from "@/shared/i18n";
import { LandingPricingTier } from "../types/landing.types";
import {
  DEFAULT_CHECKOUT_CURRENCIES,
  LiveSubscriptionPlan,
  resolvePlanPriceAmount,
} from "@/features/subscriptions/utils/pricing-calculator";

export interface LivePlanCatalogItem extends LiveSubscriptionPlan {
  descriptionAr?: string | null;
  badgeAr?: string | null;
}

export interface ResolvedBannerTier {
  tier: LandingPricingTier;
  yearlyTotal: number;
}

export function formatTierPrice(amount: number, symbol: string, isPrefixSymbol: boolean): string {
  if (amount === 0) return isPrefixSymbol ? `${symbol}0` : `0 ${symbol}`;
  return isPrefixSymbol ? `${symbol}${amount}` : `${amount} ${symbol}`;
}

export function mergeLiveBannerTiers(opts: {
  livePlans: LivePlanCatalogItem[];
  staticTiers: LandingPricingTier[];
  currencyCode: string;
  currencySymbol: string;
  locale: Locale;
}): ResolvedBannerTier[] {
  const { livePlans, staticTiers, currencyCode, currencySymbol, locale } = opts;
  if (!livePlans.length) {
    return staticTiers.map((tier) => ({
      tier,
      yearlyTotal: tier.priceYearlyMonthlyEquiv > 0 ? tier.priceMonthly * 10 : 0,
    }));
  }
  return livePlans.map((lp) => {
    const staticTier = staticTiers.find((t) => t.id === lp.slug);
    const monthly = resolvePlanPriceAmount({
      planSlug: lp.slug,
      prices: lp.prices,
      cycle: "MONTHLY",
      targetCurrency: currencyCode,
      currencies: DEFAULT_CHECKOUT_CURRENCIES,
    });
    const yearlyTotal = resolvePlanPriceAmount({
      planSlug: lp.slug,
      prices: lp.prices,
      cycle: "YEARLY",
      targetCurrency: currencyCode,
      currencies: DEFAULT_CHECKOUT_CURRENCIES,
    });
    const tier: LandingPricingTier = staticTier
      ? { ...staticTier, priceMonthly: monthly, priceYearlyMonthlyEquiv: Math.round(yearlyTotal / 12) }
      : {
          id: lp.slug,
          name: (locale === "ar" ? lp.nameAr : lp.nameEn) || lp.nameAr || lp.slug,
          subtitle: lp.descriptionAr || "",
          priceMonthly: monthly,
          priceYearlyMonthlyEquiv: Math.round(yearlyTotal / 12),
          periodMonthly: currencySymbol,
          periodYearly: currencySymbol,
          popularBadge: lp.badgeAr || undefined,
          features: [],
          ctaText: ({ ar: "اختر الباقة", en: "Choose Plan", fr: "Choisir l'offre" } as const)[locale],
          ctaPath: `/register?plan=${lp.slug}`,
        };
    return { tier, yearlyTotal };
  });
}
