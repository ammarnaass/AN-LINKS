"use client";

import React from "react";
import { CreditCard } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { PublicGatewayOption } from "@/features/appointments";

interface BookingPaymentSelectorProps {
  price: number;
  currency: string;
  gateways: PublicGatewayOption[];
  effectiveGateway: string;
  onSelectGateway: (code: string) => void;
}

/** Payment gateway selector rendered inside the bio consultation booking form. */
export function BookingPaymentSelector({
  price,
  currency,
  gateways,
  effectiveGateway,
  onSelectGateway,
}: BookingPaymentSelectorProps) {
  const { locale, t } = useTranslation();

  return (
    <div className="pt-1">
      <label className="text-[11px] font-semibold text-on-surface-variant mb-1.5 flex items-center gap-1">
        <CreditCard className="w-3.5 h-3.5 text-primary" />{" "}
        {t("bio.bookingPaymentMethod", { price, currency })}
      </label>
      {gateways.length === 0 ? (
        <p className="text-[11px] text-error bg-error/10 border border-error/25 rounded-xl p-2.5">
          {t("bio.bookingNoGateways", { currency })}
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {gateways.map((gw) => {
            const selected = effectiveGateway === gw.code;
            return (
              <button
                key={gw.code}
                type="button"
                onClick={() => onSelectGateway(gw.code)}
                className={`p-2 rounded-xl border text-start text-[11px] font-bold transition-all flex items-center justify-between cursor-pointer ${
                  selected
                    ? "bg-primary/15 border-primary text-on-surface shadow-xs"
                    : "bg-surface-container-lowest/60 border-outline-variant/30 text-on-surface-variant hover:border-outline-variant/60"
                }`}
              >
                <span className="truncate">{locale === "ar" ? gw.nameAr : gw.nameEn || gw.nameAr}</span>
                {gw.isTestMode && (
                  <span className="text-[9px] px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-500 shrink-0">
                    {t("bio.bookingTestBadge")}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
