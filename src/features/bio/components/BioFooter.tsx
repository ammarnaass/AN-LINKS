"use client";

import React from "react";
import Link from "next/link";
import { LanguageSwitcher } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";

interface BioFooterProps {
  isPreview: boolean;
  onOpenReport: () => void;
  allowRemoveBranding?: boolean;
  showBranding?: boolean;
  showReport?: boolean;
}

export function BioFooter({
  isPreview,
  onOpenReport,
  allowRemoveBranding = false,
  showBranding = false,
  showReport = true,
}: BioFooterProps) {
  const { t, direction } = useTranslation();
  const visibleBranding = !allowRemoveBranding || showBranding;

  return (
    <div dir={direction} className="pt-6 w-full flex flex-col items-center gap-3 border-t border-outline-variant/25">
      <div className="flex items-center gap-3">
        {visibleBranding && (
          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-on-surface-variant hover:text-primary transition-colors">
            <span>{t("bio.designedWith")}</span>
            <span className="font-bold text-on-surface">AN LINKS</span>
          </div>
        )}
        <LanguageSwitcher variant="minimal" />
      </div>

      {!isPreview && (
        <div className="flex items-center gap-3 text-[10px] text-outline">
          <Link href="/library" className="hover:text-primary transition">
            {t("bio.restorePurchases")}
          </Link>
          {showReport && (
            <>
              <span>•</span>
              <button
                type="button"
                onClick={onOpenReport}
                className="hover:text-red-400 transition"
              >
                {t("bio.reportContent")}
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}
