"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { BrandLogo, LanguageSwitcher, ThemeToggle } from "@/shared/ui";
import { getDictionary, getFontClass, useTranslation } from "@/shared/i18n";
import { useCurrentUser, UserNavDropdown } from "@/features/auth";
import { PRICING_PLANS } from "@/shared/constants/pricing-plans";
import { useSubscriptionCheckout } from "../hooks/useSubscriptionCheckout";
import { CheckoutPaymentPanel } from "./CheckoutPaymentPanel";
import { CheckoutPlanSummary } from "./CheckoutPlanSummary";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { locale, t } = useTranslation();
  const { isAuthenticated, isLoading } = useCurrentUser();
  const planParam = (searchParams.get("plan") || "pro").trim().toLowerCase();
  const billingParam = (searchParams.get("billing") || searchParams.get("cycle") || "").toLowerCase();

  const checkout = useSubscriptionCheckout({
    planSlug: planParam === "free" ? "pro" : planParam,
    initialYearly: billingParam === "yearly",
    locale,
  });

  const matchedStatic =
    PRICING_PLANS.find((p) => p.id === planParam && p.priceMonthly > 0) ||
    PRICING_PLANS.find((p) => p.id === "pro") ||
    PRICING_PLANS[1];

  const liveMatch = (checkout as unknown as {
    livePlans?: Array<{
      slug: string;
      nameAr?: string;
      nameEn?: string | null;
      descriptionAr?: string | null;
      descriptionEn?: string | null;
      badgeAr?: string | null;
      badgeEn?: string | null;
    }>;
  }).livePlans?.find((p) => p.slug === planParam);

  const matchedPlanId = liveMatch?.slug || matchedStatic.id;
  const dictPlans = getDictionary(locale).pricingPage.plans as Record<
    string,
    { name: string; tag: string; description: string; features: string[] }
  >;
  const localizedPlan = locale === "ar" ? null : dictPlans[matchedPlanId];
  const displayPlanName =
    (locale === "ar" ? liveMatch?.nameAr : (liveMatch?.nameEn || liveMatch?.nameAr)) ||
    localizedPlan?.name ||
    matchedStatic.name;
  const displayPlanTag =
    (locale === "ar" ? liveMatch?.badgeAr : (liveMatch?.badgeEn || liveMatch?.badgeAr)) ||
    localizedPlan?.tag ||
    matchedStatic.tag;
  const displayPlanDesc =
    (locale === "ar" ? liveMatch?.descriptionAr : (liveMatch?.descriptionEn || liveMatch?.descriptionAr)) ||
    localizedPlan?.description ||
    matchedStatic.description;
  const displayPlanFeatures = localizedPlan?.features || matchedStatic.features;

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-xs font-bold text-on-surface-variant">
        <Loader2 className="w-6 h-6 animate-spin text-primary me-2" />
        <span>{t("checkout.loading")}</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    const callback = `/checkout?plan=${matchedPlanId}&billing=${checkout.isYearly ? "yearly" : "monthly"}`;
    return (
      <div className="max-w-md mx-auto my-16 p-8 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4 shadow-xl">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
          <Sparkles className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-black text-on-surface">
          {t("checkout.signInRequiredTitle")}
        </h2>
        <p className="text-xs text-on-surface-variant">
          {t("checkout.signInRequiredDesc", { planName: displayPlanName })}
        </p>
        <Link
          href={`/login?callbackUrl=${encodeURIComponent(callback)}`}
          className="block w-full py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:brightness-110"
        >
          {t("checkout.signInToContinue")}
        </Link>
      </div>
    );
  }

  if (checkout.isSuccess) {
    return (
      <div className="max-w-lg mx-auto my-16 p-8 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-primary/20 text-primary mx-auto flex items-center justify-center border-2 border-primary">
          <Check className="w-8 h-8 stroke-[3]" />
        </div>
        <h2 className="text-2xl font-black text-on-surface">
          {t("checkout.activatedTitle")}
        </h2>
        <p className="text-sm text-on-surface-variant">
          {t("checkout.activatedDesc", { planName: displayPlanName })}
        </p>
        <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/dashboard"
            className="px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:brightness-110"
          >
            {t("checkout.goToDashboard")}
          </Link>
          <Link
            href="/dashboard/settings?tab=subscription"
            className="px-6 py-3 rounded-xl bg-surface-container-high text-on-surface font-semibold text-xs hover:bg-surface-container-highest"
          >
            {t("checkout.manageSubscription")}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <CheckoutPlanSummary
        displayPlanTag={displayPlanTag}
        displayPlanName={displayPlanName}
        displayPlanDesc={displayPlanDesc}
        displayPlanFeatures={displayPlanFeatures}
        totalWithVat={checkout.breakdown.totalWithVat}
        currencySymbol={checkout.activeCurrency.symbol}
        isYearly={checkout.isYearly}
      />

      <div className="lg:col-span-7 rounded-3xl p-6 sm:p-7 bg-surface-container border border-outline-variant/30 shadow-xl">
        <CheckoutPaymentPanel checkout={checkout} />
      </div>
    </div>
  );
}

export function CheckoutPageClient() {
  const { locale, direction, isRtl, t } = useTranslation();
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div
      className={`min-h-screen flex flex-col bg-surface text-on-surface ${getFontClass(locale)}`}
      dir={direction}
    >
      <header className="h-20 w-full border-b border-outline-variant/15 px-6 lg:px-12 flex items-center justify-between bg-surface-container-lowest/80 backdrop-blur-xl">
        <div className="flex items-center gap-4 sm:gap-6">
          <BrandLogo href="/" variant="full" size="md" />
          <Link
            href="/pricing"
            className="text-xs font-bold text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{t("checkout.backToPricing")}</span>
          </Link>
        </div>
        <div className="flex items-center gap-2 sm:gap-3">
          <LanguageSwitcher variant="minimal" placement="bottom" />
          <ThemeToggle />
          <UserNavDropdown />
        </div>
      </header>
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="p-12 text-center text-xs text-on-surface-variant">
              {t("checkout.loading")}
            </div>
          }
        >
          <CheckoutContent />
        </Suspense>
      </main>
    </div>
  );
}
