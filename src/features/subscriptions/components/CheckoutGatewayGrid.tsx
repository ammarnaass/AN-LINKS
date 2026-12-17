"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { PublicGatewayOption } from "../utils/pricing-calculator";
import {
  SUBSCRIPTION_GATEWAY_IDS,
  isGatewaySupportedForCurrency,
} from "../utils/gateway-options";

export { SUBSCRIPTION_GATEWAY_IDS, isGatewaySupportedForCurrency };

/** Payment gateway grid selector for subscription checkout. */
export function CheckoutGatewayGrid({
  selectedGateway,
  onSelectGateway,
  gatewaysDict,
  selectedCurrencyCode,
  liveGateways,
}: {
  selectedGateway: string;
  onSelectGateway: (id: (typeof SUBSCRIPTION_GATEWAY_IDS)[number]["id"]) => void;
  gatewaysDict: Record<string, string>;
  selectedCurrencyCode?: string;
  liveGateways?: PublicGatewayOption[];
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-on-surface block">{t("checkout.selectMethod")}</label>
      <div className="grid grid-cols-2 gap-2">
        {SUBSCRIPTION_GATEWAY_IDS.map((gw) => {
          const live = liveGateways?.find((g) => g.code === gw.id);
          if (liveGateways?.length && !live) return null;
          const isSupported = selectedCurrencyCode
            ? isGatewaySupportedForCurrency(gw.id, selectedCurrencyCode, liveGateways)
            : true;
          const name = gatewaysDict[gw.nameKey] || live?.nameEn || live?.nameAr || gw.id;
          const badge = "badgeKey" in gw ? gatewaysDict[gw.badgeKey] : undefined;
          return (
            <button
              key={gw.id}
              type="button"
              disabled={!isSupported}
              onClick={() => isSupported && onSelectGateway(gw.id)}
              className={`flex items-center gap-2 p-2.5 rounded-xl border text-start transition-all ${
                !isSupported
                  ? "border-outline-variant/15 bg-surface-container-low/40 text-on-surface-variant/40 opacity-50 cursor-not-allowed"
                  : selectedGateway === gw.id
                    ? "border-primary bg-primary/10 text-primary ring-1 ring-primary shadow-xs cursor-pointer"
                    : "border-outline-variant/30 bg-surface-container-low hover:bg-surface-container text-on-surface cursor-pointer"
              }`}
            >
              <span className="text-base">{gw.icon}</span>
              <div className="flex-1 min-w-0">
                <div className="text-xs font-bold truncate">{name}</div>
                {badge && <div className="text-[10px] text-primary font-semibold truncate">{badge}</div>}
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
