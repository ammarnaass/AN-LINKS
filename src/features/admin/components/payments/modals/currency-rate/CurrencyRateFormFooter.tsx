"use client";

import React from "react";
import { AppButton } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { Save } from "lucide-react";

export interface CurrencyRateFormFooterProps {
  isSaving: boolean;
  onClose: () => void;
}

export function CurrencyRateFormFooter({ isSaving, onClose }: CurrencyRateFormFooterProps) {
  const { t } = useTranslation();
  return (
    <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/20">
      <button type="button" onClick={onClose} disabled={isSaving} className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer">
        {t("common.cancel")}
      </button>
      <AppButton type="submit" variant="primary" size="sm" isLoading={isSaving} leftIcon={<Save className="w-4 h-4" />}>
        {t("admin.financials.currencies.saveRateBtn")}
      </AppButton>
    </div>
  );
}
