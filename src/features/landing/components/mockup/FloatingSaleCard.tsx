"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function FloatingSaleCard() {
  const { locale } = useTranslation();
  const content = getLandingContent(locale).phoneMockup;

  return (
    <div className="hidden lg:flex absolute -end-2 top-8 z-20 items-center gap-3 p-3.5 bg-surface-container-high/90 backdrop-blur-xl rounded-xl shadow-[0_16px_32px_rgba(0,0,0,0.6)] transform -rotate-1 hover:rotate-0 transition-transform duration-300 border border-outline-variant/25">
      <div className="w-9 h-9 rounded-lg bg-secondary-container/30 text-secondary flex items-center justify-center">
        <span className="material-symbols-outlined text-[20px]">shopping_bag</span>
      </div>
      <div className="flex flex-col">
        <span className="text-xs text-on-surface font-bold">{content.saleTitle}</span>
        <span className="text-[11px] text-on-surface-variant font-mono">{content.saleTime}</span>
      </div>
    </div>
  );
}
