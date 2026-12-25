"use client";

import React from "react";
import { LandingHeader } from "./LandingHeader";
import { PricingHeader } from "./PricingHeader";
import { PricingComparisonTable } from "./PricingComparisonTable";
import { PricingFaq } from "./PricingFaq";
import { LandingFooter } from "./LandingFooter";
import { SubscriptionCheckoutModal } from "./SubscriptionCheckoutModal";
import { PricingTiersSection } from "./PricingTiersSection";
import { usePricingPage } from "../hooks/usePricingPage";

/** Full pricing page composition: tiers, comparison table, FAQ, and checkout modal. */
export function PricingPageContent() {
  const {
    direction,
    isYearly,
    setIsYearly,
    selectedPlan,
    setSelectedPlan,
    activeCurrency,
    livePlans,
    currencyOptions,
    activeSymbol,
    displayPlans,
  } = usePricingPage();

  return (
    <div
      className="min-h-screen flex flex-col bg-surface text-on-surface selection:bg-primary-container selection:text-on-primary-container"
      dir={direction}
    >
      <LandingHeader />
      <main className="flex-1 pt-12 pb-20">
        <PricingHeader isYearly={isYearly} onToggleYearly={setIsYearly} />
        <PricingTiersSection
          displayPlans={displayPlans}
          livePlans={livePlans}
          isYearly={isYearly}
          onSelectPlan={setSelectedPlan}
          currencyCode={activeCurrency.code}
          currencySymbol={activeSymbol}
          currencyOptions={currencyOptions}
        />
        <PricingComparisonTable />
        <PricingFaq />
      </main>
      <LandingFooter />
      <SubscriptionCheckoutModal
        isOpen={Boolean(selectedPlan)}
        onClose={() => setSelectedPlan(null)}
        plan={selectedPlan}
        initialBilling={isYearly}
        livePlans={livePlans}
        initialCurrencyCode={activeCurrency.code}
      />
    </div>
  );
}
