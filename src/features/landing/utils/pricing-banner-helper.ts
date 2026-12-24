import { Locale } from "@/shared/i18n";
import { LandingPricingTier } from "../types/landing.types";
import {
  CurrencyOption,
  DEFAULT_CHECKOUT_CURRENCIES,
  LiveSubscriptionPlan,
  resolvePlanPriceAmount,
} from "@/shared/lib/pricing-calculator";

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
  currencies?: CurrencyOption[];
  locale: Locale;
}): ResolvedBannerTier[] {
  const { livePlans, staticTiers, currencyCode, currencySymbol, currencies, locale } = opts;
  const currencyList = currencies?.length ? currencies : DEFAULT_CHECKOUT_CURRENCIES;
  if (!livePlans.length) {
    return staticTiers.map((tier) => {
      if (currencyCode === "USD") {
        return {
          tier,
          yearlyTotal: tier.priceYearlyMonthlyEquiv > 0 ? tier.priceMonthly * 10 : 0,
        };
      }
      const monthly = resolvePlanPriceAmount({
        planSlug: tier.id,
        cycle: "MONTHLY",
        targetCurrency: currencyCode,
        currencies: currencyList,
      });
      const yearlyTotal = resolvePlanPriceAmount({
        planSlug: tier.id,
        cycle: "YEARLY",
        targetCurrency: currencyCode,
        currencies: currencyList,
      });
      return {
        tier: {
          ...tier,
          priceMonthly: monthly,
          priceYearlyMonthlyEquiv: Math.round(yearlyTotal / 12),
        },
        yearlyTotal,
      };
    });
  }
  return livePlans.map((lp) => {
    const staticTier = staticTiers.find((t) => t.id === lp.slug);
    const monthly = resolvePlanPriceAmount({
      planSlug: lp.slug,
      prices: lp.prices,
      cycle: "MONTHLY",
      targetCurrency: currencyCode,
      currencies: currencyList,
    });
    const yearlyTotal = resolvePlanPriceAmount({
      planSlug: lp.slug,
      prices: lp.prices,
      cycle: "YEARLY",
      targetCurrency: currencyCode,
      currencies: currencyList,
    });
    const baseName = (locale === "ar" ? lp.nameAr : lp.nameEn) || lp.nameAr || staticTier?.name || lp.slug;
    const baseDesc =
      (locale === "ar"
        ? lp.descriptionAr
        : ((lp as { descriptionEn?: string | null }).descriptionEn || lp.descriptionAr)) ||
      staticTier?.subtitle ||
      "";
    const tier: LandingPricingTier = staticTier
      ? {
          ...staticTier,
          name: baseName,
          subtitle: baseDesc,
          isPopular: Boolean((lp as { isPopular?: boolean }).isPopular ?? staticTier.isPopular),
          priceMonthly: monthly,
          priceYearlyMonthlyEquiv: Math.round(yearlyTotal / 12),
        }
      : {
          id: lp.slug,
          name: baseName,
          subtitle: baseDesc,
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
