"use client";

import React from "react";
import type { NfcCardConfigDTO } from "../types/nfc.types";
import type { NfcCarrierOption, NfcOrderDTO, NfcShippingCountryOption } from "../types/nfc-orders.types";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import { NfcOrderModal } from "./NfcOrderModal";

interface NfcDashboardOrderModalProps {
  isOpen: boolean;
  onClose: () => void;
  card: NfcCardConfigDTO | null;
  liveQrSvg: string;
  cardId?: string;
  productConfig: NfcProductConfig | null;
  carrierOptions: NfcCarrierOption[];
  shippingCountries: NfcShippingCountryOption[];
  initialReorder: NfcOrderDTO | null;
  isDirty: boolean;
  onSaveBeforeOrder: () => Promise<boolean>;
  onOrderSuccess: () => void;
}

export function NfcDashboardOrderModal(props: NfcDashboardOrderModalProps) {
  return (
    <NfcOrderModal
      isOpen={props.isOpen}
      onClose={props.onClose}
      card={props.card}
      liveQrSvg={props.liveQrSvg}
      cardId={props.cardId}
      productConfig={props.productConfig}
      carrierOptions={props.carrierOptions}
      shippingCountries={props.shippingCountries}
      initialReorder={props.initialReorder}
      isDirty={props.isDirty}
      onSaveBeforeOrder={props.onSaveBeforeOrder}
      onOrderSuccess={props.onOrderSuccess}
    />
  );
}
