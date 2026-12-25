"use client";

import React, { useState } from "react";
import { useAdminFinancials } from "../../hooks/useAdminFinancials";
import { AdminSubscriptionPlanItem } from "../../types/admin.types";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { PlansSubTab } from "../payments/tabs/PlansSubTab";
import { PlanQuotasSubTab } from "../payments/tabs/PlanQuotasSubTab";
import { CouponsSubTab } from "../payments/tabs/CouponsSubTab";
import { SubscribersSubTab } from "../payments/tabs/SubscribersSubTab";
import { PlanEditorModal } from "../payments/modals/PlanEditorModal";
import { CouponEditorModal } from "../payments/modals/CouponEditorModal";
import { SubscriptionsSubTabNav, SubscriptionSubTab } from "./SubscriptionsSubTabNav";
import { AdminSubscriptionsHeader } from "./AdminSubscriptionsHeader";
import { SubscriptionsStatsGrid } from "./SubscriptionsStatsGrid";

export interface AdminSubscriptionsContainerProps {
  initialSubTab?: SubscriptionSubTab;
  customHook?: ReturnType<typeof useAdminFinancials>;
  className?: string;
  hideSubNav?: boolean;
  hideOverviewStats?: boolean;
  title?: string;
  subtitle?: string;
  icon?: React.ReactNode;
}

export function AdminSubscriptionsContainer({
  initialSubTab = "plans",
  customHook,
  className = "",
  hideSubNav = false,
  hideOverviewStats = false,
  title,
  subtitle,
  icon,
}: AdminSubscriptionsContainerProps) {
  const { locale, direction } = useTranslation();
  const defaultHook = useAdminFinancials(initialSubTab === "subscribers" ? "plans" : initialSubTab, {
    sliceOnly: hideSubNav,
    skipOverview: hideOverviewStats,
    skipInitialFetch: Boolean(customHook),
  });
  const financials = customHook || defaultHook;
  const { overview, plans, currencies, coupons, isSaving, savePlan, deletePlan, saveQuotas, createCoupon, toggleCoupon, deleteCoupon } = financials;

  const [activeSubTab, setActiveSubTab] = useState<SubscriptionSubTab>(initialSubTab);
  const [planModalState, setPlanModalState] = useState<{ isOpen: boolean; plan: AdminSubscriptionPlanItem | null }>({
    isOpen: false,
    plan: null,
  });
  const [couponModalOpen, setCouponModalOpen] = useState(false);

  const totalPlans = overview?.totalPlans ?? plans.length;
  const activePlans = plans.filter((p) => p.isActive).length;
  const activeCoupons = coupons.filter((c) => c.isActive).length;

  return (
    <div className={`space-y-6 ${getFontClass(locale)} ${className}`} dir={direction} data-testid="admin-subscriptions-container">
      <AdminSubscriptionsHeader
        title={title}
        subtitle={subtitle}
        icon={icon}
        feedback={financials.feedback}
        onClearFeedback={financials.clearFeedback}
        isLoading={financials.isLoading}
        onRefresh={financials.refreshData}
      />

      {!hideOverviewStats && (
        <SubscriptionsStatsGrid
          totalPlans={totalPlans}
          activePlans={activePlans}
          activeCoupons={activeCoupons}
        />
      )}

      {!hideSubNav && (
        <SubscriptionsSubTabNav
          activeSubTab={activeSubTab}
          setActiveSubTab={setActiveSubTab}
          totalPlans={totalPlans}
          activeCoupons={activeCoupons}
        />
      )}

      <div className="w-full" data-testid={`subscription-subtab-${activeSubTab}`}>
        {activeSubTab === "plans" && (
          <PlansSubTab
            plans={plans}
            currencies={currencies}
            onSavePlan={savePlan}
            onDeletePlan={deletePlan}
            isSaving={isSaving}
            onOpenCreatePlan={() => setPlanModalState({ isOpen: true, plan: null })}
            onOpenEditPlan={(p) => setPlanModalState({ isOpen: true, plan: p })}
          />
        )}
        {activeSubTab === "quotas" && (
          <PlanQuotasSubTab plans={plans} onSaveQuotas={saveQuotas} isSaving={isSaving} />
        )}
        {activeSubTab === "coupons" && (
          <CouponsSubTab
            coupons={coupons}
            availablePlanSlugs={plans.map((p) => ({ slug: p.slug, nameAr: locale === "ar" ? p.nameAr : (p.nameEn || p.nameAr) }))}
            onCreateCoupon={createCoupon}
            onToggleCoupon={toggleCoupon}
            onDeleteCoupon={deleteCoupon}
            isSaving={isSaving}
            onOpenCreateCoupon={() => setCouponModalOpen(true)}
          />
        )}
        {activeSubTab === "subscribers" && (
          <SubscribersSubTab plans={plans} currencies={currencies} />
        )}
      </div>

      <PlanEditorModal
        isOpen={planModalState.isOpen}
        plan={planModalState.plan}
        currencies={currencies}
        onClose={() => setPlanModalState({ isOpen: false, plan: null })}
        onSave={async (data) => {
          const res = await savePlan(data);
          if (res) setPlanModalState({ isOpen: false, plan: null });
          return Boolean(res);
        }}
        isSaving={isSaving}
      />
      <CouponEditorModal
        isOpen={couponModalOpen}
        onClose={() => setCouponModalOpen(false)}
        availablePlanSlugs={plans.map((p) => ({ slug: p.slug, nameAr: locale === "ar" ? p.nameAr : (p.nameEn || p.nameAr) }))}
        currencyCodes={currencies.filter((c) => c.isActive).map((c) => c.code)}
        onSave={async (data) => {
          const res = await createCoupon(data);
          if (res) setCouponModalOpen(false);
          return Boolean(res);
        }}
        isSaving={isSaving}
      />
    </div>
  );
}
