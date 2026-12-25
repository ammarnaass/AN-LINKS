"use client";

import React from "react";
import { AppButton, AppCard } from "@/shared/ui";
import { toIntlLocale, type Locale } from "@/shared/i18n";
import { Crown, AlertCircle } from "lucide-react";
import type { AdminUserSubscriptionSummary } from "../../../types/admin.types";
import { SubscriptionStatusBadge } from "./SubscriptionStatusBadge";

export interface SubscriberListRow {
  userId: string;
  username: string;
  email: string;
  displayName: string;
  subscription: AdminUserSubscriptionSummary;
}

interface SubscribersListTableProps {
  items: SubscriberListRow[];
  isLoading: boolean;
  error: string | null;
  isAr: boolean;
  locale: Locale;
  onRetry: () => void;
  onManage: (row: SubscriberListRow) => void;
}

export function SubscribersListTable({
  items,
  isLoading,
  error,
  isAr,
  locale,
  onRetry,
  onManage,
}: SubscribersListTableProps) {
  return (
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
                      <AppButton variant="outline" size="sm" onClick={onRetry}>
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
                      onClick={() => onManage(row)}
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
  );
}
