"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  LandingHeader,
  PricingHeader,
  PricingCard,
  PricingComparisonTable,
  PricingFaq,
  LandingFooter,
  SubscriptionCheckoutModal,
  PRICING_PLANS,
  PricingPlan,
  fetchPublicSubscriptionPlans,
} from "@/features/landing";
import { useTranslation } from "@/shared/i18n";
import { localizePlanBadge } from "@/shared/i18n/utils/accent-contrast";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { resolveCurrencySymbol } from "@/shared/lib/money";
import { CurrencyOption, LiveSubscriptionPlan } from "@/shared/lib/pricing-calculator";
import { isUnlimitedQuota, normalizeLocalizedFeaturesJson } from "@/shared/types/subscription.types";

interface LivePlanWithMeta extends LiveSubscriptionPlan {
  descriptionAr?: string | null;
  descriptionEn?: string | null;
  badgeAr?: string | null;
  badgeEn?: string | null;
  isPopular?: boolean;
  featuresJson?: unknown;
  quotas?: {
    maxLinks?: number;
    maxSocials?: number;
    allowCustomDomain?: boolean;
    allowRemoveBranding?: boolean;
    allowAdvancedThemes?: boolean;
    allowDetailedAnalytics?: boolean;
    allowPrioritySupport?: boolean;
    customCssAllowed?: boolean;
    allowAppointments?: boolean;
    allowOutgoingWebhooks?: boolean;
    allowAiCopilot?: boolean;
    storeCommissionRate?: number;
  } | null;
}

function buildLivePlanFeatures(lp: LivePlanWithMeta, isAr: boolean): string[] {
  const bullets: string[] = [];
  const q = lp.quotas;
  if (q) {
    if (typeof q.maxLinks === "number") {
      bullets.push(
        isUnlimitedQuota(q.maxLinks)
          ? (isAr ? "روابط غير محدودة" : "Unlimited bio links")
          : (isAr ? `حتى ${q.maxLinks} رابطاً في الصفحة` : `Up to ${q.maxLinks} links`)
      );
    }
    if (typeof q.maxSocials === "number") {
      bullets.push(
        isUnlimitedQuota(q.maxSocials)
          ? (isAr ? "شبكات تواصل اجتماعي غير محدودة" : "Unlimited social profiles")
          : (isAr ? `حتى ${q.maxSocials} شبكة تواصل اجتماعي` : `Up to ${q.maxSocials} social links`)
      );
    }
    bullets.push(
      isAr
        ? `عمولة المنصة على المبيعات: ${q.storeCommissionRate ?? 5}%`
        : `${q.storeCommissionRate ?? 5}% platform store fee`
    );
    if (q.allowCustomDomain) bullets.push(isAr ? "ربط نطاق خاص (Custom Domain)" : "Custom domain support");
    if (q.allowRemoveBranding) bullets.push(isAr ? "إزالة شعار AN LINKS" : "Remove AN LINKS branding");
    if (q.allowAppointments) bullets.push(isAr ? "حجز المواعيد والاستشارات" : "Appointments & 1:1 bookings");
    if (q.allowAiCopilot) bullets.push(isAr ? "مساعد الذكاء الاصطناعي (AI Copilot)" : "AI Copilot assistant");
    if (q.allowOutgoingWebhooks) bullets.push(isAr ? "تكاملات Webhooks الصادرة" : "Outgoing Webhooks");
    if (q.customCssAllowed) bullets.push(isAr ? "تخصيص متقدم عبر Custom CSS" : "Custom CSS styling");
    if (q.allowPrioritySupport) bullets.push(isAr ? "دعم فني مخصص ذو أولوية" : "Priority support");
  }

  const extra = normalizeLocalizedFeaturesJson(lp.featuresJson);
  const localizedExtra = isAr ? extra.ar : (extra.en.length ? extra.en : extra.ar);
  for (const item of localizedExtra) {
    if (!bullets.includes(item)) bullets.push(item);
  }
  return bullets;
}

export default function PricingPage() {
  const { locale, direction, t } = useTranslation();
  const isAr = locale === "ar";
  const { activeCurrency, currencies } = useUserCurrency();
  const [isYearly, setIsYearly] = useState(true);
  const [selectedPlan, setSelectedPlan] = useState<PricingPlan | null>(null);
  const [livePlans, setLivePlans] = useState<LivePlanWithMeta[]>([]);

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetchPublicSubscriptionPlans()
      .then(({ ok, data: json }) => {
        if (!active || !ok || !json?.success) return;
        if (Array.isArray(json.plans)) setLivePlans(json.plans as LivePlanWithMeta[]);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const currencyOptions = useMemo<CurrencyOption[]>(
    () =>
      currencies.map((c) => ({
        code: c.code,
        symbol: resolveCurrencySymbol(c, locale),
        symbolEn: c.symbolEn ?? undefined,
        decimals: c.decimals,
        rate: c.exchangeRateToUSD,
        isBase: c.isBaseCurrency,
      })),
    [currencies, locale]
  );
  const activeSymbol = resolveCurrencySymbol(activeCurrency, locale);

  const displayPlans = useMemo(() => {
    if (!livePlans.length) return PRICING_PLANS;
    return livePlans.map((lp): PricingPlan => {
      const fallback = PRICING_PLANS.find((p) => p.id === lp.slug);
      const liveFeatures = buildLivePlanFeatures(lp, isAr);
      const tag = isAr
        ? (lp.badgeAr || localizePlanBadge(lp.badgeAr, locale))
        : (lp.badgeEn || localizePlanBadge(lp.badgeAr, locale));

      return {
        id: lp.slug,
        name: (isAr ? lp.nameAr : lp.nameEn) || lp.nameAr || fallback?.name || lp.slug,
        tag: tag || fallback?.tag || "",
        priceMonthly: lp.prices?.find((p) => p.currency === "USD" && p.billingCycle === "MONTHLY")?.amount ?? fallback?.priceMonthly ?? 0,
        priceYearly: Math.round((lp.prices?.find((p) => p.currency === "USD" && p.billingCycle === "YEARLY")?.amount ?? fallback?.priceYearlyTotal ?? 0) / 12),
        priceYearlyTotal: lp.prices?.find((p) => p.currency === "USD" && p.billingCycle === "YEARLY")?.amount ?? fallback?.priceYearlyTotal,
        prices: lp.prices,
        isPopular: Boolean(lp.isPopular ?? fallback?.isPopular),
        description: (isAr ? lp.descriptionAr : (lp.descriptionEn || lp.descriptionAr)) || fallback?.description || "",
        features: liveFeatures.length > 0 ? liveFeatures : (fallback?.features || []),
        ctaText: t("pricingPage.card.choosePlanBtn"),
        ctaLink: `/register?plan=${lp.slug}`,
      };
    });
  }, [livePlans, isAr, locale, t]);

  return (
    <div
      className="min-h-screen flex flex-col bg-surface text-on-surface selection:bg-primary-container selection:text-on-primary-container"
      dir={direction}
    >
      <LandingHeader />

      <main className="flex-1 pt-12 pb-20">
        <PricingHeader isYearly={isYearly} onToggleYearly={setIsYearly} />

        {/* Pricing Tiers Grid */}
        <section className="max-w-6xl mx-auto px-4 sm:px-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
            {displayPlans.map((plan) => {
              const liveMatch = livePlans.find((lp) => lp.slug === plan.id);
              return (
                <PricingCard
                  key={plan.id}
                  plan={plan}
                  isYearly={isYearly}
                  onSelectPlan={setSelectedPlan}
                  currencyCode={activeCurrency.code}
                  currencySymbol={activeSymbol}
                  livePrices={liveMatch?.prices}
                  currencies={currencyOptions}
                />
              );
            })}
          </div>
        </section>

        {/* Comparison Table */}
        <PricingComparisonTable />

        {/* FAQ Accordion */}
        <PricingFaq />
      </main>

      <LandingFooter />

      <SubscriptionCheckoutModal
        isOpen={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        plan={selectedPlan}
        initialBilling={isYearly}
        livePlans={livePlans}
        initialCurrencyCode={activeCurrency.code}
      />
    </div>
  );
}
