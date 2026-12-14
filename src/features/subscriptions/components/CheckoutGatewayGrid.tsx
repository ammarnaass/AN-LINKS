"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

const PAYMENT_GATEWAY_IDS = [
  { id: "mada", nameKey: "mada", badgeKey: "madaBadge", icon: "💳" },
  { id: "apple_pay", nameKey: "apple_pay", badgeKey: "apple_payBadge", icon: "🍏" },
  { id: "stc_pay", nameKey: "stc_pay", icon: "📱" },
  { id: "stripe", nameKey: "stripe", icon: "💳" },
  { id: "tamara", nameKey: "tamara", badgeKey: "tamaraBadge", icon: "✨" },
  { id: "tabby", nameKey: "tabby", badgeKey: "tabbyBadge", icon: "🛍️" },
] as const;

/** Payment gateway grid selector for subscription checkout. */
export function CheckoutGatewayGrid({
  selectedGateway,
  onSelectGateway,
  gatewaysDict,
}: {
  selectedGateway: string;
  onSelectGateway: (id: (typeof PAYMENT_GATEWAY_IDS)[number]["id"]) => void;
  gatewaysDict: Record<string, string>;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-1.5">
      <label className="text-xs font-bold text-on-surface block">{t("checkout.selectMethod")}</label>
      <div className="grid grid-cols-2 gap-2">
        {PAYMENT_GATEWAY_IDS.map((gw) => {
          const name = gatewaysDict[gw.nameKey];
          const badge = "badgeKey" in gw ? gatewaysDict[gw.badgeKey] : undefined;
          return (
            <button
              key={gw.id}
              type="button"
              onClick={() => onSelectGateway(gw.id)}
              className={`flex items-center gap-2 p-2.5 rounded-xl border text-start transition-all cursor-pointer ${
                selectedGateway === gw.id
                  ? "border-primary bg-primary/10 text-primary ring-1 ring-primary shadow-xs"
                  : "border-outline-variant/30 bg-surface-container-low hover:bg-surface-container text-on-surface"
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
