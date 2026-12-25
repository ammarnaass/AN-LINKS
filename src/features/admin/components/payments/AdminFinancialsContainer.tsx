"use client";

import React, { useState, useEffect } from "react";
import { FinancialSubTab, useAdminFinancials } from "../../hooks/useAdminFinancials";
import { AdminGatewayDetails, AdminSubscriptionPlanItem, AdminCurrencyItem } from "../../types/admin.types";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { GatewaysSubTab } from "./tabs/GatewaysSubTab";
import { PlansSubTab } from "./tabs/PlansSubTab";
import { PlanQuotasSubTab } from "./tabs/PlanQuotasSubTab";
import { CurrenciesSubTab } from "./tabs/CurrenciesSubTab";
import { CouponsSubTab } from "./tabs/CouponsSubTab";
import { InvoicesTransactionsSubTab } from "./tabs/InvoicesTransactionsSubTab";
import { FinancialsSubTabNav } from "./FinancialsSubTabNav";
import { FinancialsStatsOverview } from "./FinancialsStatsOverview";
import { FinancialsModalsManager } from "./FinancialsModalsManager";
import { FinancialsContainerHeader } from "./FinancialsContainerHeader";

export interface AdminFinancialsContainerProps {
  initialSubTab?: FinancialSubTab;
  initialModal?: "gateway" | "plan" | "coupon" | "currency" | null;
  initialModalData?: AdminGatewayDetails | AdminSubscriptionPlanItem | AdminCurrencyItem | null;
  customHook?: ReturnType<typeof useAdminFinancials>;
  className?: string;
  hideSubNav?: boolean;
  hideOverviewStats?: boolean;
  sliceOnly?: boolean;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

export function AdminFinancialsContainer({
  initialSubTab = "gateways",
  initialModal = null,
  initialModalData = null,
  customHook,
  className = "",
  hideSubNav = false,
  hideOverviewStats = false,
  sliceOnly,
  title,
  subtitle,
  icon,
}: AdminFinancialsContainerProps) {
  const { locale, direction } = useTranslation();
  const defaultHook = useAdminFinancials(initialSubTab, {
    sliceOnly: sliceOnly ?? hideSubNav,
    skipOverview: hideOverviewStats,
    skipInitialFetch: Boolean(customHook),
  });
  const financials = customHook || defaultHook;
  const { activeSubTab, setActiveSubTab, overview, gateways, plans, currencies, coupons, transactions, isSaving, updateGatewayConfig, savePlan, createCoupon, saveCurrency } = financials;

  useEffect(() => {
    if (!customHook) setActiveSubTab(initialSubTab);
  }, [initialSubTab, customHook, setActiveSubTab]);

  const [gatewayModalState, setGatewayModalState] = useState<{ isOpen: boolean; gateway: AdminGatewayDetails | null }>({
    isOpen: initialModal === "gateway",
    gateway: initialModal === "gateway" ? (initialModalData as AdminGatewayDetails) || null : null,
  });
  const [planModalState, setPlanModalState] = useState<{ isOpen: boolean; plan: AdminSubscriptionPlanItem | null }>({
    isOpen: initialModal === "plan",
    plan: initialModal === "plan" ? (initialModalData as AdminSubscriptionPlanItem) || null : null,
  });
  const [couponModalOpen, setCouponModalOpen] = useState(initialModal === "coupon");
  const [currencyModalState, setCurrencyModalState] = useState<{ isOpen: boolean; currency: AdminCurrencyItem | null }>({
    isOpen: initialModal === "currency",
    currency: initialModal === "currency" ? (initialModalData as AdminCurrencyItem) || null : null,
  });

  const totalGateways = overview?.totalGateways ?? gateways.length;
  const activeGateways = overview?.activeGateways ?? gateways.filter((g) => g.isEnabled).length;
  const totalPlans = overview?.totalPlans ?? plans.length;
  const activePlans = overview?.totalPlans ?? plans.filter((p) => p.isActive).length;
  const totalCurrencies = overview?.totalCurrencies ?? currencies.length;
  const totalCoupons = overview?.totalCoupons ?? coupons.length;
  const activeCoupons = overview?.totalCoupons ?? coupons.filter((c) => c.isActive).length;
  const totalRevenue = overview?.totalRevenue ?? 0;
  const reportingCurrency = overview?.reportingCurrency || currencies.find((c) => c.isBaseCurrency)?.code || "USD";
  const totalInvoices = transactions?.total ?? overview?.totalInvoices ?? 0;

  return (
    <div className={`space-y-6 ${getFontClass(locale)} ${className}`} dir={direction} data-testid="admin-financials-container">
      <FinancialsContainerHeader
        title={title}
        subtitle={subtitle}
        icon={icon}
        isLoading={financials.isLoading}
        onRefresh={financials.refreshData}
        feedback={financials.feedback}
        onClearFeedback={financials.clearFeedback}
        error={financials.error}
        onClearError={() => financials.setError(null)}
      />

      {!hideOverviewStats && (
        <FinancialsStatsOverview activeGateways={activeGateways} totalGateways={totalGateways} activePlans={activePlans} totalPlans={totalPlans} totalCurrencies={totalCurrencies} activeCoupons={activeCoupons} totalCoupons={totalCoupons} totalRevenue={totalRevenue} totalInvoices={totalInvoices} reportingCurrency={reportingCurrency} />
      )}
      {!hideSubNav && (
        <FinancialsSubTabNav activeSubTab={activeSubTab} setActiveSubTab={setActiveSubTab} activeGateways={activeGateways} totalGateways={totalGateways} totalPlans={totalPlans} totalCurrencies={totalCurrencies} activeCoupons={activeCoupons} totalInvoices={totalInvoices} />
      )}

      <div className="w-full" data-testid={`subtab-${activeSubTab}`}>
        {activeSubTab === "gateways" && <GatewaysSubTab gateways={financials.gateways} onToggleGateway={financials.toggleGateway} onSaveConfig={financials.updateGatewayConfig} isSaving={financials.isSaving} onOpenConfig={(gw) => setGatewayModalState({ isOpen: true, gateway: gw })} />}
        {activeSubTab === "plans" && <PlansSubTab plans={financials.plans} currencies={financials.currencies} onSavePlan={financials.savePlan} onDeletePlan={financials.deletePlan} isSaving={financials.isSaving} onOpenCreatePlan={() => setPlanModalState({ isOpen: true, plan: null })} onOpenEditPlan={(p) => setPlanModalState({ isOpen: true, plan: p })} />}
        {activeSubTab === "quotas" && <PlanQuotasSubTab plans={financials.plans} onSaveQuotas={financials.saveQuotas} isSaving={financials.isSaving} />}
        {activeSubTab === "currencies" && (
          <CurrenciesSubTab
            currencies={financials.currencies}
            onSaveCurrency={financials.saveCurrency}
            onAddCurrency={financials.addCurrency}
            onSyncRates={financials.syncRates}
            isSaving={financials.isSaving}
            onOpenEditRate={(c) => setCurrencyModalState({ isOpen: true, currency: c })}
          />
        )}
        {activeSubTab === "coupons" && <CouponsSubTab coupons={financials.coupons} availablePlanSlugs={financials.plans.map((p) => ({ slug: p.slug, nameAr: p.nameAr }))} onCreateCoupon={financials.createCoupon} onToggleCoupon={financials.toggleCoupon} onDeleteCoupon={financials.deleteCoupon} isSaving={financials.isSaving} onOpenCreateCoupon={() => setCouponModalOpen(true)} />}
        {activeSubTab === "transactions" && <InvoicesTransactionsSubTab transactions={financials.transactions} onFilterChange={financials.filterTransactions} isLoading={financials.isLoading} />}
      </div>

      <FinancialsModalsManager
        gatewayModalState={gatewayModalState} onCloseGatewayModal={() => setGatewayModalState({ isOpen: false, gateway: null })} onUpdateGatewayConfig={updateGatewayConfig}
        planModalState={planModalState} onClosePlanModal={() => setPlanModalState({ isOpen: false, plan: null })} onSavePlan={savePlan}
        couponModalOpen={couponModalOpen} onCloseCouponModal={() => setCouponModalOpen(false)} onCreateCoupon={createCoupon} availablePlanSlugs={plans.map((p) => ({ slug: p.slug, nameAr: p.nameAr }))}
        currencies={currencies}
        currencyModalState={currencyModalState} onCloseCurrencyModal={() => setCurrencyModalState({ isOpen: false, currency: null })} onSaveCurrency={saveCurrency}
        isSaving={isSaving}
      />
    </div>
  );
}
export { FinancialsSubTabNav, FinancialsStatsOverview, FinancialsModalsManager };
