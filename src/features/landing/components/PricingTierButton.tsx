"use client";

import React from "react";
import Link from "next/link";
import type { LandingPricingTier } from "../types/landing.types";
import { useTranslation } from "@/shared/i18n";
import { useCurrentUser } from "@/features/auth";

export function PricingTierButton({ tier, isYearly }: { tier: LandingPricingTier; isYearly: boolean }) {
  const { isAuthenticated } = useCurrentUser();
  const { t } = useTranslation();
  const isFree = tier.id === "free";

  const checkoutUrl = `/checkout?plan=${tier.id}&billing=${isYearly ? "yearly" : "monthly"}`;
  const href = isFree
    ? isAuthenticated
      ? "/dashboard"
      : "/register"
    : isAuthenticated
      ? checkoutUrl
      : `/login?callbackUrl=${encodeURIComponent(checkoutUrl)}`;

  const buttonText = isAuthenticated
    ? isFree
      ? t("pricingPage.card.dashboardBtn")
      : t("pricingPage.card.upgradeBtn")
    : tier.ctaText;

  return (
    <Link
      href={href}
      className={`mt-8 block w-full py-3.5 px-4 rounded-lg font-bold text-xs text-center transition-all cursor-pointer ${
        tier.isPopular
          ? "bg-primary-container hover:bg-primary text-on-primary-container hover:text-on-primary shadow-[0_0_20px_rgba(16,185,129,0.4)]"
          : "bg-surface-container-high hover:bg-surface-container-highest text-on-surface"
      }`}
    >
      {buttonText}
    </Link>
  );
}
