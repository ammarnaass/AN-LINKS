"use client";

import React from "react";
import { AlertCircle, CheckCircle2, X } from "lucide-react";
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
