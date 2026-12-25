"use client";

import React from "react";
import { AppButton } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { CreditCard, RotateCcw, CheckCircle2, AlertCircle, X } from "lucide-react";

interface FinancialsContainerHeaderProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  isLoading: boolean;
  onRefresh: () => void;
  feedback: { type: "success" | "error"; message: string } | null;
  onClearFeedback: () => void;
  error: string | null;
  onClearError: () => void;
}

export function FinancialsContainerHeader({
  title,
  subtitle,
  icon,
  isLoading,
  onRefresh,
  feedback,
  onClearFeedback,
  error,
  onClearError,
}: FinancialsContainerHeaderProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              {icon || <CreditCard className="w-4 h-4" />}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-on-surface">
              {title || t("admin.financials.defaultTitle")}
            </h2>
          </div>
          <p className="text-xs text-on-surface-variant">
            {subtitle || t("admin.financials.defaultSubtitle")}
          </p>
        </div>
        <AppButton variant="outline" size="sm" onClick={onRefresh} isLoading={isLoading} leftIcon={<RotateCcw className="w-3.5 h-3.5" />}>
          {t("admin.shell.refreshData")}
        </AppButton>
      </div>

      {feedback && (
        <div role="status" aria-live="polite" className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold ${feedback.type === "success" ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30" : "bg-error/10 text-error border border-error/30"}`}>
          <div className="flex items-center gap-2">
            {feedback.type === "success" ? <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" /> : <AlertCircle className="w-4 h-4 shrink-0 text-error" />}
            <span>{feedback.message}</span>
          </div>
          <button type="button" onClick={onClearFeedback} className="p-1 rounded-lg hover:bg-surface-container/50 text-on-surface-variant hover:text-on-surface cursor-pointer" aria-label={t("admin.shell.closeNotice")}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}

      {error && !feedback && (
        <div role="alert" className="p-4 rounded-xl flex items-center justify-between bg-error/10 text-error border border-error/30 text-xs font-semibold">
          <div className="flex items-center gap-2"><AlertCircle className="w-4 h-4 shrink-0 text-error" /><span>{error}</span></div>
          <button type="button" onClick={onClearError} className="p-1 rounded-lg hover:bg-surface-container/50 text-on-surface-variant hover:text-on-surface cursor-pointer" aria-label={t("admin.shell.closeAlert")}><X className="w-3.5 h-3.5" /></button>
        </div>
      )}
    </>
  );
}
