"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function InstantCommerceCard() {
  const { locale } = useTranslation();
  const c = getLandingContent(locale).features.commerce;

  return (
    <div className="lg:col-span-4 bg-surface-container-low rounded-xl p-8 flex flex-col justify-between group hover:bg-surface-container transition-all duration-300 shadow-md border border-white/5">
      <div className="flex flex-col gap-4">
        <div className="w-12 h-12 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-[28px]">payments</span>
        </div>
        <h3 className="text-xl font-bold text-on-surface">{c.title}</h3>
        <p className="text-sm text-on-surface-variant leading-relaxed">{c.desc}</p>
      </div>
      <div className="mt-8 flex items-center gap-3 p-3 bg-surface-container-high/60 rounded-xl border border-white/5">
        <span className="material-symbols-outlined text-primary text-[24px]">contactless</span>
        <div className="flex flex-col">
          <span className="text-xs font-bold text-on-surface">{c.oneClick}</span>
          <span className="text-[11px] text-on-surface-variant">{c.oneClickDesc}</span>
        </div>
      </div>
    </div>
  );
}
