"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { LandingPricingTier, PricingBannerSectionProps } from "../types/landing.types";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../constants/i18n";
import { useCurrentUser } from "@/features/auth";
import {
  LivePlanCatalogItem,
  formatTierPrice,
  mergeLiveBannerTiers,
} from "../utils/pricing-banner-helper";
import { fetchPublicSubscriptionPlans } from "../services/landing.client";

function BillingToggle({ isYearly, onToggle }: { isYearly: boolean; onToggle: () => void }) {
  const { locale, direction } = useTranslation();
  const content = getLandingContent(locale).pricing;
  const isRtl = direction === "rtl";

  return (
    <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 bg-surface-container px-4 py-2 rounded-xl mb-10 border border-white/5">
      <span className={`text-xs font-semibold ${!isYearly ? "text-on-surface" : "text-on-surface-variant"}`}>
        {content.monthly}
      </span>
      <button
        aria-label="Toggle billing cycle"
        onClick={onToggle}
        className="w-12 h-7 bg-primary-container rounded-full relative p-1 transition-colors flex items-center cursor-pointer"
        type="button"
      >
        <span
          className={`w-5 h-5 rounded-full bg-on-primary-container shadow-md transition-transform transform ${
            isYearly ? (isRtl ? "-translate-x-5" : "translate-x-5") : "translate-x-0"
          }`}
        />
      </button>
      <div className="flex items-center gap-2">
        <span className={`text-xs font-semibold ${isYearly ? "text-on-surface" : "text-on-surface-variant"}`}>
          {content.yearly}
        </span>
        <span className="px-2 py-0.5 rounded-full bg-primary-container/20 text-primary text-xs font-bold">
          {content.save}
        </span>
      </div>
    </div>
  );
}

function PricingTierButton({ tier, isYearly }: { tier: LandingPricingTier; isYearly: boolean }) {
  const { isAuthenticated } = useCurrentUser();
  const { locale } = useTranslation();
  let router: ReturnType<typeof useRouter> | null = null;
  try {
    // eslint-disable-next-line react-hooks/rules-of-hooks
    router = useRouter();
  } catch {
    // SSR / test harness fallback
  }
  const isFree = tier.id === "free";

  const handleCtaClick = (e: React.MouseEvent) => {
    if (isFree) {
      if (isAuthenticated) {
        e.preventDefault();
        router?.push?.("/dashboard");
      }
      return;
    }
    e.preventDefault();
    const checkoutUrl = `/checkout?plan=${tier.id}&billing=${isYearly ? "yearly" : "monthly"}`;
    const target = isAuthenticated ? checkoutUrl : `/login?callbackUrl=${encodeURIComponent(checkoutUrl)}`;
    if (router?.push) router.push(target);
    else window.location.href = target;
  };

  const buttonText = isAuthenticated
    ? isFree
      ? ({ ar: "لوحة التحكم", en: "Dashboard", fr: "Tableau de bord" } as const)[locale]
      : ({ ar: "الترقية والاشتراك الآن", en: "Upgrade & Subscribe Now", fr: "Passer à l'offre maintenant" } as const)[locale]
    : tier.ctaText;

  return (
    <button
      type="button"
      onClick={handleCtaClick}
      className={`mt-8 block w-full py-3.5 px-4 rounded-lg font-bold text-xs text-center transition-all cursor-pointer ${
        tier.isPopular
          ? "bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary shadow-[0_0_20px_rgba(16,185,129,0.4)]"
          : "bg-surface-container-high hover:bg-surface-container-highest text-on-surface"
      }`}
    >
      {buttonText}
    </button>
  );
}

function PricingTierCard({
  tier,
  isYearly,
  currencySymbol,
  yearlyTotal,
}: {
  tier: LandingPricingTier;
  isYearly: boolean;
  currencySymbol: string;
  yearlyTotal?: number;
}) {
  const { locale } = useTranslation();
  const price = isYearly ? tier.priceYearlyMonthlyEquiv : tier.priceMonthly;
  const period = isYearly ? tier.periodYearly : tier.periodMonthly;
  const isPrefixSymbol = currencySymbol === "$";
  const suffix = ({ ar: "/ شهر", en: "/mo", fr: "/mois" } as const)[locale];
  const displayPrice =
    tier.priceMonthly === 0 ? formatTierPrice(0, currencySymbol, isPrefixSymbol) : formatTierPrice(price, currencySymbol, isPrefixSymbol);
  const annualNote =
    isYearly && tier.priceMonthly > 0 && yearlyTotal !== undefined
      ? `${formatTierPrice(yearlyTotal, currencySymbol, isPrefixSymbol)} / ${({ ar: "سنوياً", en: "yr", fr: "an" } as const)[locale]}`
      : null;

  return (
    <div
      className={`flex flex-col justify-between p-7 rounded-xl shadow-md border ${
        tier.isPopular
          ? "bg-surface-container border-primary/50 shadow-[0_0_40px_rgba(16,185,129,0.25)] relative xl:-translate-y-2"
          : "bg-surface-container-lowest border-white/5"
      }`}
    >
      {tier.popularBadge && (
        <div className="absolute -top-3.5 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-primary-container text-on-primary-container text-xs font-bold shadow-md whitespace-nowrap">
          {tier.popularBadge}
        </div>
      )}

      <div className="flex flex-col gap-5">
        <div className="flex flex-col gap-1.5">
          <h3 className="text-lg font-bold text-on-surface">{tier.name}</h3>
          <p className="text-xs text-on-surface-variant min-h-[32px]">{tier.subtitle}</p>
        </div>
        <div className="flex flex-col gap-1">
          <div className="flex items-baseline gap-2 flex-wrap">
            <span className={`text-3xl font-bold font-mono ${tier.isPopular ? "text-primary" : "text-on-surface"}`}>
              {displayPrice}
            </span>
            <span className="text-xs text-on-surface-variant">{tier.priceMonthly === 0 ? period : suffix}</span>
          </div>
          {annualNote && <span className="text-[11px] font-semibold text-primary">{annualNote}</span>}
        </div>
        <div className="flex flex-col gap-3 pt-3">
          {tier.features.map((feat, i) => (
            <div key={i} className={`flex items-start gap-2.5 text-xs ${feat.included ? "text-on-surface" : "text-outline"}`}>
              <span className={`material-symbols-outlined text-[18px] shrink-0 ${feat.included ? "text-primary" : "text-outline"}`}>
                {feat.included ? "check_circle" : "block"}
              </span>
              <span className={feat.bold ? "font-bold text-primary" : ""}>{feat.text}</span>
            </div>
          ))}
        </div>
      </div>

      <PricingTierButton tier={tier} isYearly={isYearly} />
    </div>
  );
}

export function PricingBannerSection(_props: PricingBannerSectionProps) {
  void _props;
  const [isYearly, setIsYearly] = useState(false);
  const [livePlans, setLivePlans] = useState<LivePlanCatalogItem[]>([]);
  const [liveCurrency, setLiveCurrency] = useState<{ code: string; symbol: string } | null>(null);
  const { locale } = useTranslation();
  const content = getLandingContent(locale).pricing;

  useEffect(() => {
    if (typeof fetch !== "function") return;
    let active = true;
    fetchPublicSubscriptionPlans()
      .then(({ ok, data }) => {
        if (!active || !ok || !data?.success) return;
        const json = data as {
          success?: boolean;
          plans?: LivePlanCatalogItem[];
          currency?: { code?: string; symbol?: string };
        };
        if (Array.isArray(json.plans)) setLivePlans(json.plans);
        if (json.currency?.code) {
          setLiveCurrency({
            code: String(json.currency.code).toUpperCase(),
            symbol: json.currency.symbol || String(json.currency.code),
          });
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const effectiveCurrency = liveCurrency || (locale === "ar" ? { code: "SAR", symbol: "ر.س" } : { code: "USD", symbol: "$" });

  const resolvedTiers = useMemo(
    () =>
      mergeLiveBannerTiers({
        livePlans,
        staticTiers: content.tiers,
        currencyCode: effectiveCurrency.code,
        currencySymbol: effectiveCurrency.symbol,
        locale,
      }),
    [livePlans, content.tiers, effectiveCurrency.code, effectiveCurrency.symbol, locale]
  );

  return (
    <section id="pricing" className="w-full py-24 px-6 lg:px-12 bg-surface-container-low">
      <div className="max-w-7xl mx-auto flex flex-col items-center">
        <div className="flex flex-col items-center text-center gap-3 mb-10">
          <span className="text-xs uppercase tracking-widest text-primary font-bold">{content.tag}</span>
          <h2 className="text-2xl sm:text-3xl lg:text-4xl font-bold text-on-surface">{content.title}</h2>
          <p className="text-sm text-on-surface-variant max-w-lg">{content.subtitle}</p>
        </div>

        <BillingToggle isYearly={isYearly} onToggle={() => setIsYearly(!isYearly)} />

        <div className="w-full grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6 items-stretch">
          {resolvedTiers.map(({ tier, yearlyTotal }) => (
            <PricingTierCard
              key={tier.id}
              tier={tier}
              isYearly={isYearly}
              currencySymbol={effectiveCurrency.symbol}
              yearlyTotal={yearlyTotal}
            />
          ))}
        </div>

        <p className="mt-8 text-xs text-on-surface-variant text-center">{content.vatDisclosure}</p>
      </div>
    </section>
  );
}
