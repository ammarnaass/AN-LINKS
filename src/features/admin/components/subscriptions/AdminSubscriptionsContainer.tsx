"use client";

import React, { useState } from "react";
import { useAdminFinancials } from "../../hooks/useAdminFinancials";
import { AdminSubscriptionPlanItem } from "../../types/admin.types";
import { AppButton } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { Package, RotateCcw } from "lucide-react";
import { PlansSubTab } from "../payments/tabs/PlansSubTab";
import { PlanQuotasSubTab } from "../payments/tabs/PlanQuotasSubTab";
import { CouponsSubTab } from "../payments/tabs/CouponsSubTab";
import { SubscribersSubTab } from "../payments/tabs/SubscribersSubTab";
import { PlanEditorModal } from "../payments/modals/PlanEditorModal";
import { CouponEditorModal } from "../payments/modals/CouponEditorModal";
import { SubscriptionsSubTabNav, SubscriptionSubTab } from "./SubscriptionsSubTabNav";
import { SubscriptionsFeedbackBanner } from "./SubscriptionsFeedbackBanner";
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
  const { t, locale, direction } = useTranslation();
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-5 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div>
          <div className="flex items-center gap-2.5 mb-1">
            <div className="w-8 h-8 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              {icon || <Package className="w-4 h-4" />}
            </div>
            <h2 className="text-base sm:text-lg font-bold text-on-surface">
              {title || t("admin.financials.subs.defaultTitle")}
            </h2>
          </div>
          <p className="text-xs text-on-surface-variant">
            {subtitle || t("admin.financials.subs.defaultSubtitle")}
          </p>
        </div>
        <AppButton
          variant="outline"
          size="sm"
          onClick={financials.refreshData}
          isLoading={financials.isLoading}
          leftIcon={<RotateCcw className="w-3.5 h-3.5" />}
        >
          {t("admin.shell.refreshData")}
        </AppButton>
      </div>

      {financials.feedback && (
        <SubscriptionsFeedbackBanner
          feedback={financials.feedback}
          onClear={financials.clearFeedback}
        />
      )}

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
