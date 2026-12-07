"use client";

import React from "react";
import Link from "next/link";
import { Sparkles, Crown, Zap, ArrowUpRight, Calendar, Sliders } from "lucide-react";
import { useTranslation, getDictionary, getFontClass, toIntlLocale } from "@/shared/i18n";
import { DashboardPlanData } from "../hooks/useDashboardPlan";

export interface DashboardPlanPopoverProps {
  planData: DashboardPlanData;
  onClose: () => void;
}

export function DashboardPlanPopover({ planData, onClose }: DashboardPlanPopoverProps) {
  const { t, direction, locale } = useTranslation();
  const fontClass = getFontClass(locale);
  const isVip = planData.planSlug === "vip";
  const isPro = planData.planSlug === "pro" || (planData.isSubscribed && !isVip);

  const usagePercent = Math.min(
    100,
    Math.round((planData.quotas.linksUsed / Math.max(1, planData.quotas.linksMax)) * 100)
  );

  const dateLocale = toIntlLocale(locale);
  const formattedPeriodEnd = planData.currentPeriodEnd
    ? new Date(planData.currentPeriodEnd).toLocaleDateString(dateLocale, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const isAnnual = planData.billingCycle === "ANNUAL" || planData.billingCycle === "YEARLY";
  const cycleLabel = isAnnual ? t("plan.yearly") : t("plan.monthly");

  const dictPlans = getDictionary(locale).pricingPage.plans as Record<string, { name?: string }>;
  const displayPlanName =
    planData.planSlug === "free"
      ? t("plan.freePlanName")
      : locale === "ar"
        ? planData.planName
        : dictPlans[planData.planSlug]?.name || planData.planNameEn || planData.planName;

  return (
    <div
      role="dialog"
      aria-label={t("plan.popoverAriaLabel")}
      className={`absolute end-0 mt-2 w-80 rounded-2xl bg-surface-container-lowest/95 backdrop-blur-2xl border border-outline-variant/40 shadow-2xl p-4 z-50 animate-in fade-in zoom-in-95 duration-150 ${fontClass} text-start`}
      dir={direction}
    >
      {/* Plan Header */}
      <div className="flex items-center justify-between pb-3 border-b border-outline-variant/20">
        <div className="flex items-center gap-2.5">
          <div
            className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 border ${
              isVip
                ? "bg-amber-500/15 border-amber-500/35 text-amber-500"
                : isPro
                  ? "bg-primary/15 border-primary/35 text-primary"
                  : "bg-surface-container-high border-outline-variant/30 text-primary"
            }`}
          >
            {isVip ? <Crown className="w-5 h-5" /> : isPro ? <Zap className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
          </div>
          <div>
            <h4 className="font-black text-sm text-on-surface">{displayPlanName}</h4>
            <span className="text-[11px] text-on-surface-variant">
              {planData.isSubscribed ? t("plan.activeSub") : t("plan.currentPlan")}
            </span>
          </div>
        </div>

        <span
          className={`text-[10px] px-2 py-0.5 rounded-full font-bold ${
            isVip
              ? "bg-amber-500/20 text-amber-700 dark:text-amber-300"
              : isPro
                ? "bg-primary/20 text-primary"
                : "bg-surface-container text-on-surface-variant border border-outline-variant/30"
          }`}
        >
          {planData.isSubscribed ? cycleLabel : t("plan.free")}
        </span>
      </div>

      {/* Subscription Details & Renewal */}
      <div className="py-3 space-y-2.5 text-xs">
        <div className="p-2.5 rounded-xl bg-surface-container-low border border-outline-variant/20 space-y-1.5">
          <div className="flex items-center justify-between text-on-surface-variant text-[11px]">
            <span className="flex items-center gap-1">
              <Calendar className="w-3.5 h-3.5 text-primary" />
              <span>{t("plan.billingCycle")}</span>
            </span>
            <span className="font-bold text-on-surface">{cycleLabel}</span>
          </div>

          {formattedPeriodEnd ? (
            <p className="text-[11px] text-on-surface-variant flex items-center justify-between">
              <span>{t("plan.nextRenewal")}</span>
              <span className="font-bold text-primary">{formattedPeriodEnd}</span>
            </p>
          ) : (
            <p className="text-[11px] text-on-surface-variant">
              {t("plan.freePlanHint")}
            </p>
          )}
        </div>

        {/* Links Quota Meter */}
        <div className="space-y-1.5 pt-1">
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-on-surface-variant flex items-center gap-1">
              <Sliders className="w-3 h-3 text-secondary" />
              <span>{t("plan.linksUsage")}</span>
            </span>
            <span className="font-bold text-on-surface font-mono">
              {planData.quotas.linksUsed} / {planData.quotas.linksMax >= 9999 ? "∞" : planData.quotas.linksMax}
            </span>
          </div>
          <div className="w-full h-1.5 rounded-full bg-surface-container-high overflow-hidden">
            <div
              className={`h-full rounded-full transition-all duration-300 ${
                usagePercent >= 90 ? "bg-error" : "bg-primary"
              }`}
              style={{ width: `${usagePercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Action Buttons */}
      <div className="pt-2 border-t border-outline-variant/20 flex flex-col gap-2">
        <Link
          href="/dashboard/settings?tab=subscription"
          onClick={onClose}
          className="flex items-center justify-center gap-1.5 w-full py-2 rounded-xl bg-primary text-on-primary font-bold text-xs hover:brightness-110 transition-all shadow-sm"
        >
          <span>{t("plan.manageBilling")}</span>
          <ArrowUpRight className="w-3.5 h-3.5 rtl:-scale-x-100" />
        </Link>
      </div>
    </div>
  );
}
