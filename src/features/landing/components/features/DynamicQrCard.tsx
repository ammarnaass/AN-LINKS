"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { getLandingContent } from "../../constants/i18n";

export function DynamicQrCard() {
  const { locale } = useTranslation();
  const qr = getLandingContent(locale).features.qr;

  return (
    <div className="lg:col-span-4 bg-surface-container-low rounded-xl p-8 flex flex-col justify-between group hover:bg-surface-container transition-all duration-300 shadow-md border border-white/5">
      <div className="flex flex-col gap-4">
        <div className="w-12 h-12 rounded-xl bg-secondary-container/30 text-secondary flex items-center justify-center">
          <span className="material-symbols-outlined text-[28px]">qr_code_2</span>
        </div>
        <h3 className="text-xl font-bold text-on-surface">{qr.title}</h3>
        <p className="text-sm text-on-surface-variant leading-relaxed">{qr.desc}</p>
      </div>
      <div className="mt-8 flex items-center justify-between p-3 bg-surface-container-high/60 rounded-xl border border-white/5">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-lg bg-surface-container-lowest p-1.5 flex items-center justify-center text-primary">
            <span className="material-symbols-outlined text-[36px]">qr_code</span>
          </div>
          <div className="flex flex-col">
            <span className="text-xs font-bold text-on-surface">SVG / PNG / PDF</span>
            <span className="text-[11px] text-on-surface-variant">300 DPI Vector</span>
          </div>
        </div>
        <span className="material-symbols-outlined text-primary text-[20px]">download</span>
      </div>
    </div>
  );
}
