"use client";

import React from "react";
import { AppButton } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { Package, RotateCcw } from "lucide-react";
import { SubscriptionsFeedbackBanner } from "./SubscriptionsFeedbackBanner";

interface AdminSubscriptionsHeaderProps {
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
  feedback: { type: "success" | "error"; message: string } | null;
  onClearFeedback: () => void;
  isLoading: boolean;
  onRefresh: () => void;
}

export function AdminSubscriptionsHeader({
  title,
  subtitle,
  icon,
  feedback,
  onClearFeedback,
  isLoading,
  onRefresh,
}: AdminSubscriptionsHeaderProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              {icon || <Package className="w-4 h-4" />}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-on-surface">
              {title || t("admin.financials.subs.defaultTitle")}
            </h2>
          </div>
          <p className="text-xs text-on-surface-variant">
            {subtitle || t("admin.financials.subs.defaultSubtitle")}
          </p>
        </div>
        <AppButton
          variant="outline"
          size="sm"
          onClick={onRefresh}
          isLoading={isLoading}
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
        >
          {t("admin.shell.refreshData")}
        </AppButton>
      </div>

      {feedback && (
        <SubscriptionsFeedbackBanner
          feedback={feedback}
          onClear={onClearFeedback}
        />
      )}
    </>
  );
}
