"use client";

import React from "react";
import { AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";

export interface GatewayFeeData {
  feePercentage: number;
  feeFixed: number;
  supportedCurrencies: string;
}

export interface GatewayFeeSettingsProps {
  data: GatewayFeeData;
  onChange: <K extends keyof GatewayFeeData>(key: K, value: GatewayFeeData[K]) => void;
}

export function GatewayFeeSettings({ data, onChange }: GatewayFeeSettingsProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <AppInput
          label={t("admin.financials.gateways.feePctLabel")} type="number" step="0.01"
          value={data.feePercentage} onChange={(e) => onChange("feePercentage", Number(e.target.value))}
        />
        <AppInput
          label={t("admin.financials.gateways.feeFixedLabel")} type="number" step="0.01"
          value={data.feeFixed} onChange={(e) => onChange("feeFixed", Number(e.target.value))}
        />
      </div>

      <AppInput
        label={t("admin.financials.gateways.supportedCurrenciesLabel")} placeholder="SAR, USD, AED, KWD, EGP"
        value={data.supportedCurrencies} onChange={(e) => onChange("supportedCurrencies", e.target.value)}
        dir="ltr"
      />
    </>
  );
}

export default GatewayFeeSettings;
