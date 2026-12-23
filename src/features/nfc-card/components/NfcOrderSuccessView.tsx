"use client";

import React from "react";
import { CheckCircle2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { NfcCarrierOption, NfcOrderDTO } from "../types/nfc-orders.types";

interface NfcOrderSuccessViewProps {
  order: NfcOrderDTO;
  selectedCarrier: NfcCarrierOption;
  onClose: () => void;
}

/** Confirmation view shown after an NFC physical card order is placed. */
export function NfcOrderSuccessView({ order, selectedCarrier, onClose }: NfcOrderSuccessViewProps) {
  const { locale, t } = useTranslation();
  const { formatPrice } = useUserCurrency();
  const carrierName =
    locale === "ar"
      ? selectedCarrier.nameAr
      : locale === "fr"
        ? (selectedCarrier.nameFr || selectedCarrier.nameEn)
        : selectedCarrier.nameEn;

  return (
    <div className="text-center py-6 space-y-4">
      <div className="w-16 h-16 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center">
        <CheckCircle2 className="w-8 h-8" />
      </div>
      <h3 className="text-lg font-bold">{t("portals.nfcModal.successTitle")}</h3>
      <p className="text-xs text-on-surface-variant max-w-sm mx-auto">
        {t("portals.nfcModal.successDesc", { carrier: carrierName, city: order.city })}
      </p>
      <div className="p-3.5 bg-surface-container-high rounded-xl text-xs space-y-1.5 border border-outline-variant/20">
        <div className="font-mono text-primary font-bold">
          {t("portals.nfcModal.orderIdLabel")} {order.id}
        </div>
        <div className="flex items-center justify-center gap-3 text-on-surface-variant font-mono text-[11px]">
          <span>×{order.quantity ?? 1}</span>
          <span>·</span>
          <span>{formatPrice(order.amountTotal, order.currency, order.currency)}</span>
        </div>
        {order.programmedUrl && (
          <div className="text-[10px] font-mono text-on-surface-variant truncate pt-1" dir="ltr">
            {order.programmedUrl}
          </div>
        )}
      </div>
      <button
        onClick={onClose}
        type="button"
        className="w-full py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs cursor-pointer"
      >
        {t("portals.nfcModal.closeAndTrack")}
      </button>
    </div>
  );
}
