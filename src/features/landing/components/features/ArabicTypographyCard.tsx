"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function ArabicTypographyCard() {
  const { locale } = useTranslation();
  const typo = getLandingContent(locale).features.typography;

  return (
    <div className="lg:col-span-5 bg-surface-container-low rounded-xl p-8 flex flex-col justify-between relative overflow-hidden group hover:bg-surface-container transition-all duration-300 shadow-md border border-white/5">
      <div className="absolute bottom-0 start-0 w-60 h-60 bg-secondary-container/15 rounded-full blur-[70px] pointer-events-none" />
      <div className="flex flex-col gap-4 z-10">
        <div className="w-12 h-12 rounded-xl bg-secondary-container/30 text-secondary flex items-center justify-center">
          <span className="material-symbols-outlined text-[28px]">palette</span>
        </div>
        <h3 className="text-xl font-bold text-on-surface">{typo.title}</h3>
        <p className="text-sm text-on-surface-variant leading-relaxed">{typo.desc}</p>
      </div>
      <div className="mt-8 z-10 flex flex-wrap gap-2.5">
        {typo.fonts.map((f, i) => (
          <span
            key={f}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
              i === typo.fonts.length - 1 ? "bg-secondary-container/40 text-secondary" : "bg-surface-container-high text-on-surface hover:text-primary"
            }`}
          >
            {f}
          </span>
        ))}
      </div>
    </div>
  );
}
