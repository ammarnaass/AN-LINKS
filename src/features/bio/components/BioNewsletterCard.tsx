"use client";

import React from "react";
import { Mail, CheckCircle2, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";
import { useBioNewsletter } from "../hooks/useBioNewsletter";

interface BioNewsletterCardProps {
  username: string;
  displayName: string;
  accentColor?: string | null;
  buttonClass?: string;
  isPreview?: boolean;
  styleMode?: "full" | "compact";
  title?: string | null;
  subtitle?: string | null;
  buttonText?: string | null;
}

export function BioNewsletterCard({
  username,
  displayName,
  accentColor = "#3B82F6",
  buttonClass = "",
  isPreview = false,
  styleMode = "full",
  title,
  subtitle,
  buttonText,
}: BioNewsletterCardProps) {
  const { t } = useTranslation();
  const effectiveAccent = accentColor || "#3B82F6";
  const accentTextClass = getAccentContrastTextClass(effectiveAccent);
  const effectiveTitle = title?.trim() || t("bio.newsletterDefaultTitle", { name: displayName });
  const effectiveSubtitle = subtitle?.trim() || t("bio.newsletterDefaultSubtitle");
  const effectiveButtonText = buttonText?.trim() || t("bio.newsletterDefaultButton");

  const { email, setEmail, isLoading, isSuccess, errorMessage, handleSubmit } =
    useBioNewsletter(username, isPreview);

  if (isSuccess) {
    return (
      <div className="w-full my-3 p-4 rounded-2xl border border-emerald-500/25 bg-emerald-500/10 backdrop-blur-md flex items-center gap-3 text-emerald-700 dark:text-emerald-400 animate-fadeIn">
        <CheckCircle2 className="w-5 h-5 shrink-0 text-emerald-700 dark:text-emerald-400" />
        <div className="text-xs">
          <p className="font-bold">{t("bio.newsletterSuccessTitle")}</p>
          <p className="text-[11px] text-emerald-700/80 dark:text-emerald-300/80 mt-0.5">
            {t("bio.newsletterSuccessSubtitle", { title: effectiveTitle })}
          </p>
        </div>
      </div>
    );
  }

  const isCompact = styleMode === "compact";

  return (
    <div className={`w-full my-3 ${isCompact ? "p-3" : "p-4"} rounded-2xl border border-outline-variant/30 bg-surface-container/50 backdrop-blur-md shadow-lg flex flex-col gap-2.5`}>
      <div className="flex items-center gap-2 text-on-surface">
        <div
          className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
          style={{ backgroundColor: `${effectiveAccent}25`, color: effectiveAccent }}
        >
          <Mail className="w-4 h-4" />
        </div>
        <div className="text-start flex-1">
          <h4 className="text-xs font-bold text-on-surface">{effectiveTitle}</h4>
          {!isCompact && <p className="text-[10px] text-on-surface-variant">{effectiveSubtitle}</p>}
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2 mt-1">
        <input
          type="email"
          required
          aria-label={t("bio.newsletterPlaceholder")}
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder={t("bio.newsletterPlaceholder")}
          disabled={isLoading}
          className="flex-1 bg-surface-container-lowest/80 border border-outline-variant/30 rounded-xl px-3 py-2 text-xs text-on-surface placeholder:text-outline focus:outline-none focus:border-primary transition"
        />
        <button
          type="submit"
          disabled={isLoading}
          className={`px-3.5 py-2 rounded-xl text-xs font-bold ${accentTextClass} transition flex items-center gap-1.5 shrink-0 shadow-sm ${buttonClass}`}
          style={{ backgroundColor: effectiveAccent }}
        >
          {isLoading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <span>{effectiveButtonText}</span>
          )}
        </button>
      </form>

      {errorMessage && (
        <p className="text-[10px] text-red-400 font-medium text-start mt-0.5">{errorMessage}</p>
      )}
    </div>
  );
}
