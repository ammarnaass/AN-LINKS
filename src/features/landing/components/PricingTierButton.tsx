"use client";

import React from "react";
import { useRouter } from "next/navigation";
import type { LandingPricingTier } from "../types/landing.types";
import { useTranslation } from "@/shared/i18n";
import { useCurrentUser } from "@/features/auth";

export function PricingTierButton({ tier, isYearly }: { tier: LandingPricingTier; isYearly: boolean }) {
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
