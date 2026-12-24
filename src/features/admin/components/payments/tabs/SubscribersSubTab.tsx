"use client";

import React, { useState } from "react";
import { AppButton, AppCard } from "@/shared/ui";
import { getFontClass, toIntlLocale, useTranslation } from "@/shared/i18n";
import { Search, Crown, RefreshCw, AlertCircle } from "lucide-react";
import type {
  AdminCurrencyItem,
  AdminSubscriptionPlanItem,
  AdminUserSubscriptionSummary,
} from "../../../types/admin.types";
import { useAdminSubscribers } from "../../../hooks/financials/useAdminSubscribers";
import { SubscriptionStatusBadge } from "./SubscriptionStatusBadge";
import { UserSubscriptionEditorModal, type UserSubscriptionEditorTarget } from "../modals/UserSubscriptionEditorModal";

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

      <AppCard className="p-0 overflow-hidden bg-surface-container-low border-outline-variant/30">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-start text-xs">
            <thead className="bg-surface-container text-on-surface-variant border-b border-outline-variant/20">
              <tr>
                <th className="py-3 px-4 font-bold">{isAr ? "المستخدم" : "User"}</th>
                <th className="py-3 px-4 font-bold">{isAr ? "الباقة والمصدر" : "Plan & Source"}</th>
                <th className="py-3 px-4 font-bold">{isAr ? "الدورة / المبلغ" : "Cycle / Paid"}</th>
                <th className="py-3 px-4 font-bold">{isAr ? "تاريخ الانتهاء" : "Period End"}</th>
                <th className="py-3 px-4 font-bold text-end">{isAr ? "إدارة" : "Manage"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/15">
              {items.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-on-surface-variant">
                    {isLoading ? (
                      isAr ? "جاري التحميل..." : "Loading..."
                    ) : error ? (
                      <div className="inline-flex flex-col items-center gap-2 text-error">
                        <div className="inline-flex items-center gap-1.5 font-semibold">
                          <AlertCircle className="w-4 h-4 shrink-0" />
                          <span>{isAr ? `تعذر تحميل قائمة المشتركين (${error})` : `Failed to load subscribers (${error})`}</span>
                        </div>
                        <AppButton variant="outline" size="sm" onClick={() => void reload()}>
                          {isAr ? "إعادة المحاولة" : "Retry"}
                        </AppButton>
                      </div>
                    ) : (
                      isAr ? "لا توجد نتائج مطابقة" : "No matching subscribers"
                    )}
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.userId} className="hover:bg-surface-container/40 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-on-surface">{row.displayName}</div>
                      <div className="text-[11px] font-mono text-primary" dir="ltr">@{row.username} · {row.email}</div>
                    </td>
                    <td className="py-3 px-4"><SubscriptionStatusBadge subscription={row.subscription} /></td>
                    <td className="py-3 px-4 font-mono text-on-surface-variant">
                      {row.subscription.billingCycle} · {row.subscription.amountPaid} {row.subscription.currency}
                    </td>
                    <td className="py-3 px-4 font-mono text-on-surface-variant">
                      {row.subscription.billingCycle === "LIFETIME"
                        ? (isAr ? "مدى الحياة" : "Lifetime")
                        : row.subscription.currentPeriodEnd
                        ? new Date(row.subscription.currentPeriodEnd).toLocaleDateString(toIntlLocale(locale))
                        : "—"}
                    </td>
                    <td className="py-3 px-4 text-end">
                      <AppButton
                        variant="outline"
                        size="sm"
                        leftIcon={<Crown className="w-3.5 h-3.5 text-primary" />}
                        onClick={() => setEditorTarget(row)}
                      >
                        {isAr ? "إدارة الاشتراك" : "Manage Plan"}
                      </AppButton>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </AppCard>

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
