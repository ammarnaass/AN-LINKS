"use client";

import React from "react";
import { AlertCircle, CheckCircle2, Package, Sparkles, Tag, X } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export function SubscriptionsFeedbackBanner({
  feedback,
  onClear,
}: {
  feedback: { type: "success" | "error"; message: string };
  onClear: () => void;
}) {
  const { t } = useTranslation();

  return (
    <div
      role="status"
      aria-live="polite"
      className={`p-4 rounded-xl flex items-center justify-between text-xs font-semibold ${
        feedback.type === "success"
          ? "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30"
          : "bg-error/10 text-error border border-error/30"
      }`}
    >
      <div className="flex items-center gap-2">
        {feedback.type === "success" ? (
          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
        ) : (
          <AlertCircle className="w-4 h-4 shrink-0 text-error" />
        )}
        <span>{feedback.message}</span>
      </div>
      <button
        type="button"
        onClick={onClear}
        className="p-1 rounded-lg hover:bg-surface-container/50 text-on-surface-variant hover:text-on-surface cursor-pointer"
        aria-label={t("admin.shell.closeNotice")}
      >
        <X className="w-3.5 h-3.5" />
      </button>
    </div>
  );
}

export function SubscriptionsStatsGrid({
  totalPlans,
  activePlans,
  activeCoupons,
}: {
  totalPlans: number;
  activePlans: number;
  activeCoupons: number;
}) {
  const { t } = useTranslation();

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between">
        <div>
          <span className="text-xs text-on-surface-variant font-medium">{t("admin.financials.subs.totalPlans")}</span>
          <p className="text-xl font-bold font-mono text-on-surface mt-1">{totalPlans}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
          <Package className="w-5 h-5" />
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between">
        <div>
          <span className="text-xs text-on-surface-variant font-medium">{t("admin.financials.subs.activePlans")}</span>
          <p className="text-xl font-bold font-mono text-emerald-400 mt-1">{activePlans}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center">
          <Sparkles className="w-5 h-5" />
        </div>
      </div>
      <div className="p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30 flex items-center justify-between">
        <div>
          <span className="text-xs text-on-surface-variant font-medium">{t("admin.financials.subs.activeCoupons")}</span>
          <p className="text-xl font-bold font-mono text-secondary mt-1">{activeCoupons}</p>
        </div>
        <div className="w-10 h-10 rounded-xl bg-secondary/10 text-secondary flex items-center justify-center">
          <Tag className="w-5 h-5" />
        </div>
      </div>
    </div>
  );
}
