"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function BrokenLinkCard() {
  const { locale } = useTranslation();
  const s = getLandingContent(locale).features.sentinel;

  return (
    <div className="lg:col-span-7 bg-surface-container-low rounded-xl p-8 flex flex-col justify-between relative overflow-hidden group hover:bg-surface-container transition-all duration-300 shadow-md border border-white/5">
      <div className="absolute top-0 end-0 w-80 h-80 bg-primary-container/10 rounded-full blur-[80px] pointer-events-none" />
      <div className="flex flex-col gap-4 z-10">
        <div className="w-12 h-12 rounded-xl bg-primary-container/20 text-primary flex items-center justify-center">
          <span className="material-symbols-outlined text-[28px]">link_off</span>
        </div>
        <div className="flex items-center gap-3">
          <h3 className="text-xl font-bold text-on-surface">{s.title}</h3>
          <span className="px-2.5 py-0.5 rounded-full bg-primary-container text-on-primary-container text-xs font-bold">{s.badge}</span>
        </div>
        <p className="text-sm text-on-surface-variant max-w-lg leading-relaxed">{s.desc}</p>
      </div>

      <div className="mt-8 z-10 bg-surface-container-high/90 rounded-xl p-4 flex items-center justify-between gap-4 border border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-full bg-primary-container text-on-primary-container flex items-center justify-center shrink-0">
            <span className="material-symbols-outlined text-[22px]">chat</span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold text-on-surface">{s.alertTitle}</span>
            <span className="text-xs text-on-surface-variant">{s.alertDesc}</span>
          </div>
        </div>
        <span className="shrink-0 px-3 py-1.5 rounded-lg bg-surface-container text-primary text-xs font-bold">{s.alertStatus}</span>
      </div>
    </div>
  );
}
