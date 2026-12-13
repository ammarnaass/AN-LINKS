"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function AnalyticsCard() {
  const { locale } = useTranslation();
  const a = getLandingContent(locale).features.analytics;

  return (
    <div className="lg:col-span-4 bg-surface-container-low rounded-xl p-8 flex flex-col justify-between group hover:bg-surface-container transition-all duration-300 shadow-md border border-white/5">
      <div className="flex flex-col gap-4">
        <div className="w-12 h-12 rounded-xl bg-tertiary-container/30 text-tertiary flex items-center justify-center">
          <span className="material-symbols-outlined text-[28px]">query_stats</span>
        </div>
        <h3 className="text-xl font-bold text-on-surface">{a.title}</h3>
        <p className="text-sm text-on-surface-variant leading-relaxed">{a.desc}</p>
      </div>
      <div className="mt-8 flex flex-col gap-2 bg-surface-container-high/60 p-4 rounded-xl border border-white/5">
        <div className="flex justify-between items-center text-on-surface-variant text-xs">
          <span>{a.ctrLabel}</span>
          <span className="text-tertiary font-bold font-mono">18.4%</span>
        </div>
        <div className="w-full bg-surface-container-lowest h-2 rounded-full overflow-hidden flex">
          <div className="bg-primary h-full w-[65%] rounded-full" />
          <div className="bg-tertiary h-full w-[25%]" />
        </div>
        <div className="flex justify-between text-outline text-[11px] font-mono mt-1">
          <span>{a.sources.ig}</span>
          <span>{a.sources.tt}</span>
          <span>{a.sources.other}</span>
        </div>
      </div>
    </div>
  );
}
