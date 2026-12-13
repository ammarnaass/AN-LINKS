"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function FloatingHealthCard() {
  const { locale } = useTranslation();
  const content = getLandingContent(locale).phoneMockup;

  return (
    <div className="hidden lg:flex absolute -end-6 bottom-16 z-20 items-center gap-3.5 p-4 bg-surface-container-high/90 backdrop-blur-xl rounded-xl shadow-[0_16px_32px_rgba(0,0,0,0.6)] w-64 transform rotate-2 hover:rotate-0 transition-transform duration-300 border border-outline-variant/25">
      <div className="w-10 h-10 rounded-lg bg-primary-container/20 flex items-center justify-center text-primary shrink-0">
        <span className="material-symbols-outlined text-[24px]">verified_user</span>
      </div>
      <div className="flex flex-col min-w-0">
        <div className="flex items-center gap-1.5">
          <span className="text-xs font-bold text-on-surface">{content.sentinelTitle}</span>
          <span className="w-2 h-2 rounded-full bg-primary-container" />
        </div>
        <span className="text-xs text-primary truncate">{content.sentinelDesc}</span>
      </div>
    </div>
  );
}
