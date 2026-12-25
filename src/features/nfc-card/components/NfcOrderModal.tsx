"use client";

import React from "react";
import { X } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import { NfcCarrierOption, NfcOrderDTO } from "../types/nfc-orders.types";
import { useNfcOrderModal } from "../hooks/useNfcOrderModal";
import { NfcOrderSuccessView } from "./NfcOrderSuccessView";
import { NfcOrderModalForm } from "./NfcOrderModalForm";
import {
  CountryOption,
  DEFAULT_CARRIERS,
  DEFAULT_COUNTRIES,
} from "./NfcOrderFormFields";

interface NfcOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  card?: NfcCardConfigDTO | null;
  liveQrSvg?: string;
  cardId?: string;
  productConfig?: NfcProductConfig | null;
  carrierOptions?: NfcCarrierOption[];
  shippingCountries?: CountryOption[];
  initialReorder?: NfcOrderDTO | null;
  isDirty?: boolean;
  onSaveBeforeOrder?: () => Promise<boolean>;
  onOrderSuccess?: (order: NfcOrderDTO) => void;
}

export function NfcOrderModal({
  isOpen,
  onClose,
  card,
  liveQrSvg,
  cardId,
  productConfig,
  carrierOptions,
  shippingCountries,
  initialReorder,
  isDirty = false,
  onSaveBeforeOrder,
  onOrderSuccess,
}: NfcOrderModalProps) {
  const { locale, direction, t } = useTranslation();
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  const order = useNfcOrderModal({
    isOpen,
    cardId: card?.id ?? cardId,
    cardMaterial: card?.material,
    productConfig,
    initialReorder,
    isDirty,
    onSaveBeforeOrder,
    onOrderSuccess,
  });

  useEscapeKey(isOpen, onClose);
  if (!isOpen) return null;

  const carriers = carrierOptions && carrierOptions.length > 0 ? carrierOptions : DEFAULT_CARRIERS;
  const countries = shippingCountries && shippingCountries.length > 0 ? shippingCountries : DEFAULT_COUNTRIES;
  const selectedCarrier = carriers.find((c) => c.code === order.carrier) || carriers[0];
  const modalTitle = productConfig
    ? l(productConfig.titleAr, productConfig.titleEn, productConfig.titleFr)
    : t("portals.nfcModal.title");
  const modalSubtitle = productConfig
    ? l(productConfig.subtitleAr, productConfig.subtitleEn, productConfig.subtitleFr)
    : t("portals.nfcModal.subtitle");

  return (
    <div
      className={`fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="nfc-order-modal-title"
        className="bg-surface-container rounded-2xl max-w-lg w-full p-5 sm:p-6 pb-0 border border-outline-variant/30 shadow-2xl relative text-on-surface max-h-[92vh] overflow-y-auto"
      >
        <button
          onClick={onClose}
          type="button"
          aria-label={t("common.close")}
          className="absolute top-4 end-4 p-1 rounded-lg text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {order.successOrder ? (
          <div className="pb-6">
            <NfcOrderSuccessView order={order.successOrder} selectedCarrier={selectedCarrier} onClose={onClose} />
          </div>
        ) : (
          <NfcOrderModalForm
            order={order}
            card={card}
            productConfig={productConfig}
            liveQrSvg={liveQrSvg}
            carriers={carriers}
            countries={countries}
            selectedCarrier={selectedCarrier}
            title={modalTitle}
            subtitle={modalSubtitle}
            isDirty={isDirty}
            dirtyNotice={t("portals.nfcModal.dirtyNotice")}
          />
        )}
      </div>
    </div>
  );
}
