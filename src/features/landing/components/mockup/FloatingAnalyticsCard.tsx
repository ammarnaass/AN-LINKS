"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function FloatingAnalyticsCard() {
  const { locale } = useTranslation();
  const content = getLandingContent(locale).phoneMockup;

  return (
    <div className="hidden lg:flex absolute -start-6 top-12 z-20 flex-col gap-2 p-4 bg-surface-container-high/90 backdrop-blur-xl rounded-xl shadow-[0_16px_32px_rgba(0,0,0,0.6)] w-60 transform -rotate-2 hover:rotate-0 transition-transform duration-300 border border-outline-variant/25">
      <div className="flex items-center justify-between">
        <span className="text-xs text-on-surface-variant font-semibold">{content.analyticsTitle}</span>
        <span className="inline-flex p-1 rounded-md bg-primary-container/15 text-primary">
          <span className="material-symbols-outlined text-[18px]">trending_up</span>
        </span>
      </div>
      <div className="flex items-baseline gap-2">
        <span className="text-sm font-bold text-on-surface font-mono">CTR · UTM</span>
        <span className="text-xs text-primary font-bold font-mono">{content.analyticsGrowth}</span>
      </div>
      <svg className="w-full h-8 text-primary overflow-visible mt-1" fill="none" viewBox="0 0 100 24">
        <path d="M0 18 Q 20 8, 35 15 T 65 5 T 100 2" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="2.5" />
        <path d="M0 18 Q 20 8, 35 15 T 65 5 T 100 2 L 100 24 L 0 24 Z" fill="currentColor" fillOpacity="0.1" />
      </svg>
    </div>
  );
}
