"use client";

import React, { useState, useRef, useEffect } from "react";
import { Sparkles, Crown, Zap, ChevronDown } from "lucide-react";
import { useTranslation, getDictionary, getFontClass } from "@/shared/i18n";
import { useDashboardPlan } from "../hooks/useDashboardPlan";
import { DashboardPlanPopover } from "./DashboardPlanPopover";

export function DashboardPlanBadge() {
  const { planData } = useDashboardPlan();
  const { t, direction, locale } = useTranslation();
  const fontClass = getFontClass(locale);
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setIsOpen(false);
      }
    }
    if (isOpen) {
      document.addEventListener("mousedown", handleClickOutside);
      document.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const isBusiness = planData.planSlug === "business";
  const isPro = planData.planSlug === "pro" || (planData.isSubscribed && !isBusiness);
  const dictPlans = getDictionary(locale).pricingPage.plans as Record<string, { name?: string }>;
  const displayPlanName =
    planData.planSlug === "free"
      ? t("plan.freePlanName")
      : locale === "ar"
        ? planData.planName
        : planData.planNameEn || dictPlans[planData.planSlug]?.name || planData.planName;

  const containerClasses = isBusiness
    ? "border-amber-500/35 bg-amber-500/10 hover:bg-amber-500/15 hover:border-amber-500/60"
    : isPro
      ? "border-primary/30 bg-primary/10 hover:bg-primary/15 hover:border-primary/50"
      : "border-outline-variant/30 bg-surface-container-low hover:bg-surface-container hover:border-primary/40";

  return (
    <div className={`relative inline-block text-start ${fontClass}`} dir={direction} ref={containerRef}>
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        aria-expanded={isOpen}
        aria-haspopup="dialog"
        title={t("plan.badgeTitle", { planName: displayPlanName })}
        aria-label={t("plan.badgeAriaLabel")}
        className={`group flex items-center gap-1.5 sm:gap-2 px-2.5 sm:px-3 py-1.5 rounded-full sm:rounded-2xl border text-xs font-bold transition-all duration-200 select-none cursor-pointer shadow-xs hover:shadow-sm ${containerClasses}`}
      >
        {isBusiness ? (
          <span className="flex items-center gap-1.5 text-amber-600 dark:text-amber-400">
            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-amber-500/20 border border-amber-500/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Crown className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-amber-500" />
            </div>
            <span className="hidden sm:inline font-black text-on-surface text-xs">
              {displayPlanName}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/25 text-amber-700 dark:text-amber-300 font-extrabold tracking-wide">
              BUSINESS
            </span>
          </span>
        ) : isPro ? (
          <span className="flex items-center gap-1.5 text-primary">
            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-primary/20 border border-primary/40 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Zap className="w-3 h-3 sm:w-3.5 sm:h-3.5 text-primary" />
            </div>
            <span className="hidden sm:inline font-bold text-on-surface text-xs">
              {displayPlanName}
            </span>
            <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-primary/25 text-primary font-bold">
              PRO
            </span>
          </span>
        ) : (
          <span className="flex items-center gap-1.5 text-on-surface-variant group-hover:text-on-surface">
            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-primary/10 text-primary flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
              <Sparkles className="w-3 h-3 sm:w-3.5 sm:h-3.5" />
            </div>
            <span className="hidden md:inline font-medium text-xs text-on-surface">
              {displayPlanName}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] px-2 py-0.5 rounded-full bg-primary/15 text-primary font-bold group-hover:bg-primary group-hover:text-on-primary transition-all shadow-xs">
              {t("plan.upgrade")}
            </span>
          </span>
        )}

        <ChevronDown
          className={`w-3 h-3 text-on-surface-variant transition-transform duration-200 ${
            isOpen ? "rotate-180 text-primary" : ""
          }`}
        />
      </button>

      {isOpen && (
        <DashboardPlanPopover
          planData={planData}
          onClose={() => setIsOpen(false)}
        />
      )}
    </div>
  );
}
