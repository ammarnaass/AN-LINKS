"use client";

import React from "react";
import { Eye, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";

interface NewsletterBioCardPreviewProps {
  enabled: boolean;
  accent: string;
  previewTitle: string;
  previewSubtitle: string;
  previewButtonText: string;
}

export function NewsletterBioCardPreview({
  enabled,
  accent,
  previewTitle,
  previewSubtitle,
  previewButtonText,
}: NewsletterBioCardPreviewProps) {
  const { t } = useTranslation();

  return (
    <div className="lg:col-span-5 p-4 rounded-2xl bg-surface-container-lowest/80 border border-outline-variant/25 space-y-3">
      <div className="flex items-center gap-2 text-xs font-bold text-on-surface-variant">
        <Eye className="w-4 h-4 text-primary" />
        <span>{t("newsletter.livePreview")}</span>
        {!enabled && (
          <span className="text-[10px] text-amber-700 dark:text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded-md font-medium">
            {t("newsletter.currentlyHidden")}
          </span>
        )}
      </div>

      <div className="w-full p-4 rounded-2xl border border-outline-variant/30 bg-surface-container/60 backdrop-blur-md shadow-lg flex flex-col gap-2.5">
        <div className="flex items-center gap-2 text-on-surface">
          <div
            className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: `${accent}25`, color: accent }}
          >
            <Sparkles className="w-4 h-4" />
          </div>
          <div className="text-start flex-1 truncate">
            <h4 className="text-xs font-bold text-on-surface truncate">{previewTitle}</h4>
            <p className="text-[10px] text-on-surface-variant truncate">{previewSubtitle}</p>
          </div>
        </div>

        <div className="flex gap-2 mt-1">
          <div className="flex-1 bg-surface-container-lowest/80 border border-outline-variant/30 rounded-xl px-3 py-2 text-[11px] text-outline">
            {t("newsletter.previewEmailPlaceholder")}
          </div>
          <div
            className={`px-3.5 py-2 rounded-xl text-xs font-bold ${getAccentContrastTextClass(accent)} shrink-0 text-center`}
            style={{ backgroundColor: accent }}
          >
            {previewButtonText}
          </div>
        </div>
      </div>
    </div>
  );
}
