"use client";

import React from "react";
import { AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";

export interface CurrencyRateNameFieldsProps {
  nameAr: string;
  nameEn: string;
  onNameArChange: (value: string) => void;
  onNameEnChange: (value: string) => void;
}

export function CurrencyRateNameFields({
  nameAr,
  nameEn,
  onNameArChange,
  onNameEnChange,
}: CurrencyRateNameFieldsProps) {
  const { t } = useTranslation();
  return (
    <div className="grid grid-cols-2 gap-3">
      <AppInput label={t("admin.financials.plans.nameArLabel")} value={nameAr} onChange={(e) => onNameArChange(e.target.value)} />
      <AppInput label={t("admin.financials.plans.nameEnLabel")} value={nameEn} onChange={(e) => onNameEnChange(e.target.value)} dir="ltr" />
    </div>
  );
}
