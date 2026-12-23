"use client";

import React from "react";
import { Mail } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { BioModuleCardStyle } from "@/shared/types/appearance-config.types";

interface PhoneNewsletterPreviewCardProps {
  newsletterEnabled?: boolean | null;
  newsletterTitle?: string | null;
  newsletterStyle: BioModuleCardStyle;
  accentColor?: string | null;
  onFocus?: () => void;
}

export function PhoneNewsletterPreviewCard({
  newsletterEnabled,
  newsletterTitle,
  newsletterStyle,
  accentColor,
  onFocus,
}: PhoneNewsletterPreviewCardProps) {
  const { t } = useTranslation();
  const isSample = newsletterEnabled === false;
  const accent = accentColor || "#4edea3";
  const heading = newsletterTitle?.trim() || t("appearance.phoneNewsletterTitle");

  return (
    <div
      onClick={onFocus}
      className={`w-full my-2 rounded-xl bg-surface-container-low/80 border border-outline-variant/25 cursor-pointer ${
        newsletterStyle === "compact" ? "p-2.5 flex items-center justify-between gap-2" : "p-3 space-y-2"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-1.5 text-[11px] font-bold text-on-surface truncate">
          <Mail className="w-3 h-3 shrink-0" style={{ color: accent }} />
          <span className="truncate">{heading}</span>
        </div>
        {isSample && (
          <span className="text-[9px] px-1.5 py-0.5 rounded bg-primary/15 text-primary font-semibold shrink-0">
            {t("appearance.samplePreviewBadge")}
          </span>
        )}
      </div>

      {newsletterStyle === "compact" ? (
        <span
          className="text-[10px] px-2 py-0.5 rounded-md font-bold shrink-0 text-slate-950"
          style={{ backgroundColor: accent }}
        >
          {t("appearance.phoneNewsletterCta")}
        </span>
      ) : (
        <div className="flex items-center gap-1.5">
          <div className="flex-1 px-2.5 py-1.5 rounded-lg bg-surface-container border border-outline-variant/20 text-[10px] text-on-surface-variant text-start">
            name@email.com
          </div>
          <span
            className="text-[10px] px-2.5 py-1.5 rounded-lg font-bold shrink-0 text-slate-950"
            style={{ backgroundColor: accent }}
          >
            {t("appearance.phoneNewsletterCta")}
          </span>
        </div>
      )}
    </div>
  );
}
