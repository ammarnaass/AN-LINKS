"use client";

import React from "react";
import { useNfcDashboard } from "../hooks/useNfcDashboard";
import { NfcCardStudio } from "./NfcCardStudio";
import { NfcOrdersTrackerCard } from "./NfcOrdersTrackerCard";
import { NfcCheckoutBanner } from "./NfcCheckoutBanner";
import { NfcOrderCtaButton } from "./NfcOrderCtaButton";
import { NfcDashboardOrderModal } from "./NfcDashboardOrderModal";

/** Dashboard NFC studio page: card designer, physical order flow, and orders tracker. */
export function NfcDashboard() {
  const d = useNfcDashboard();
  const formattedBasePrice =
    d.baseCardPrice !== null ? d.formatPrice(d.baseCardPrice, d.referenceCurrency, d.activeCurrency.code) : null;
  const orderingPaused = d.productConfig?.isOrderingEnabled === false;

  const openNewOrder = () => {
    if (orderingPaused) return;
    d.setReorderTarget(null);
    d.setIsOrderModalOpen(true);
  };
  const orderCta = (fullWidth: boolean) => (
    <NfcOrderCtaButton
      fullWidth={fullWidth}
      orderingPaused={orderingPaused}
      locale={d.locale}
      formattedBasePrice={formattedBasePrice}
      t={d.t}
      onClick={openNewOrder}
    />
  );

  return (
    <div className="space-y-6">
      <NfcCheckoutBanner banner={d.checkoutBanner} />
      <NfcCardStudio
        productConfig={d.productConfig}
        onCardLoaded={d.handleCardLoaded}
        onLiveQrChange={d.setLiveQrSvg}
        onDirtyChange={d.setIsDirty}
        registerSaveHandler={d.registerSaveHandler}
        headerActionSlot={orderCta(false)}
        mobileBottomSlot={orderCta(true)}
      />
      <NfcOrdersTrackerCard
        key={d.trackerKey}
        highlightOrderId={d.paidOrderId}
        onReorder={(order) => {
          d.setReorderTarget(order);
          d.setIsOrderModalOpen(true);
        }}
      />
      <NfcDashboardOrderModal
        isOpen={d.isOrderModalOpen}
        onClose={() => d.setIsOrderModalOpen(false)}
        card={d.loadedCard}
        liveQrSvg={d.liveQrSvg}
        cardId={d.cardId}
        productConfig={d.productConfig}
        carrierOptions={d.carrierOptions}
        shippingCountries={d.shippingCountries}
        initialReorder={d.reorderTarget}
        isDirty={d.isDirty}
        onSaveBeforeOrder={async () => (d.saveCardRef.current ? d.saveCardRef.current() : true)}
        onOrderSuccess={() => d.setTrackerKey((k) => k + 1)}
      />
    </div>
  );
}
