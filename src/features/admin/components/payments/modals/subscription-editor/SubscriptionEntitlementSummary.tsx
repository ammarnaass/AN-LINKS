"use client";

import React from "react";
import { toIntlLocale, type Locale } from "@/shared/i18n";
import type { AdminUserSubscriptionSummary } from "../../../../types/admin.types";
import { SubscriptionStatusBadge } from "../../tabs/SubscriptionStatusBadge";

export interface SubscriptionEntitlementSummaryProps {
  subscription: AdminUserSubscriptionSummary | null | undefined;
  isAr: boolean;
  locale: Locale;
}

export function SubscriptionEntitlementSummary({
  subscription,
  isAr,
  locale,
}: SubscriptionEntitlementSummaryProps) {
  return (
    <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 flex flex-wrap items-center justify-between gap-2 text-xs">
      <div className="space-y-1">
        <div className="text-on-surface-variant">{isAr ? "الحالة الفعلية الحالية:" : "Current Effective Entitlement:"}</div>
        <SubscriptionStatusBadge subscription={subscription} />
      </div>
      {subscription?.currentPeriodEnd && (
        <div className="text-end font-mono text-[11px] text-on-surface-variant">
          {isAr ? "ينتهي:" : "Ends:"} {new Date(subscription.currentPeriodEnd).toLocaleDateString(toIntlLocale(locale))}
        </div>
      )}
    </div>
  );
}
