"use client";

import React from "react";
import { Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface PhoneFooterBarProps {
  showBranding: boolean;
  showReport: boolean;
  onFocus?: () => void;
}

export function PhoneFooterBar({ showBranding, showReport, onFocus }: PhoneFooterBarProps) {
  const { t } = useTranslation();

  if (!showBranding && !showReport) return null;

  return (
    <div
      onClick={onFocus}
      className="relative z-10 pt-3 pb-1 flex flex-col items-center gap-1 text-[10px] text-outline mt-auto shrink-0 cursor-pointer"
    >
      {showBranding && (
        <div className="flex items-center gap-1">
          <Sparkles className="w-3 h-3 text-primary" />
          <span>
            {t("appearance.phonePoweredBy")} AN LINKS
          </span>
        </div>
      )}
      {showReport && <span className="opacity-70">{t("bio.reportContent")}</span>}
    </div>
  );
}
