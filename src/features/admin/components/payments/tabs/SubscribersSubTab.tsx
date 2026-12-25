"use client";

import React, { useState } from "react";
import { AppButton } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { Search, RefreshCw } from "lucide-react";
import type {
  AdminCurrencyItem,
  AdminSubscriptionPlanItem,
  AdminUserSubscriptionSummary,
} from "../../../types/admin.types";
import { useAdminSubscribers } from "../../../hooks/financials/useAdminSubscribers";
import { UserSubscriptionEditorModal, type UserSubscriptionEditorTarget } from "../modals/UserSubscriptionEditorModal";
import { SubscribersListTable } from "./SubscribersListTable";

export interface SubscribersSubTabProps {
  plans: AdminSubscriptionPlanItem[];
  currencies?: AdminCurrencyItem[];
}

export function SubscribersSubTab({ plans, currencies = [] }: SubscribersSubTabProps) {
  const { locale, direction } = useTranslation();
  const isAr = locale === "ar";
  const {
    items,
    isLoading,
    error,
    search,
    setSearch,
    planSlug,
    setPlanSlug,
    source,
    setSource,
    reload,
    applyUpdatedSummary,
  } = useAdminSubscribers();
  const [editorTarget, setEditorTarget] = useState<UserSubscriptionEditorTarget | null>(null);

  const handleUpdated = (userId: string, nextSub: AdminUserSubscriptionSummary) => {
    applyUpdatedSummary(userId, nextSub);
    setEditorTarget((prev) => (prev && prev.userId === userId ? { ...prev, subscription: nextSub } : prev));
  };

  return (
    <div className={`space-y-4 ${getFontClass(locale)}`} dir={direction}>
      <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
        <div className="relative md:col-span-2">
          <Search className="w-4 h-4 text-on-surface-variant absolute top-1/2 -translate-y-1/2 start-3" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? "ابحث بالاسم، @username أو البريد..." : "Search name, @username or email..."}
            className="w-full ps-9 pe-3 py-2 rounded-xl border border-outline-variant/40 bg-surface-container-low text-xs text-on-surface outline-none focus:ring-1 focus:ring-primary"
          />
        </div>
        <select value={planSlug} onChange={(e) => setPlanSlug(e.target.value)} className="px-3 py-2 rounded-xl border border-outline-variant/40 bg-surface-container-low text-xs text-on-surface outline-none">
          <option value="">{isAr ? "كل الباقات" : "All Plans"}</option>
          {plans.map((p) => <option key={p.id} value={p.slug}>{isAr ? p.nameAr : p.nameEn}</option>)}
        </select>
        <div className="flex items-center gap-2">
          <select value={source} onChange={(e) => setSource(e.target.value)} className="flex-1 px-3 py-2 rounded-xl border border-outline-variant/40 bg-surface-container-low text-xs text-on-surface outline-none">
            <option value="">{isAr ? "كل المصادر" : "All Sources"}</option>
            <option value="ADMIN_GRANT">{isAr ? "منح إدارية" : "Admin Grants"}</option>
            <option value="MANUAL_ADMIN">{isAr ? "تحصيل يدوي" : "Manual Invoices"}</option>
            <option value="GATEWAY">{isAr ? "بوابات دفع" : "Gateways"}</option>
          </select>
          <AppButton variant="outline" size="sm" isLoading={isLoading} onClick={() => void reload()} leftIcon={<RefreshCw className="w-3.5 h-3.5" />} aria-label="Refresh" />
        </div>
      </div>

      <SubscribersListTable
        items={items}
        isLoading={isLoading}
        error={error}
        isAr={isAr}
        locale={locale}
        onRetry={() => void reload()}
        onManage={setEditorTarget}
      />

      <UserSubscriptionEditorModal
        isOpen={Boolean(editorTarget)}
        target={editorTarget}
        plans={plans}
        currencies={currencies}
        onClose={() => setEditorTarget(null)}
        onUpdated={handleUpdated}
      />
    </div>
  );
}

export default SubscribersSubTab;
