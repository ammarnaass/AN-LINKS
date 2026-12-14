"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../constants/i18n";

export function BillingToggle({ isYearly, onToggle }: { isYearly: boolean; onToggle: () => void }) {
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
