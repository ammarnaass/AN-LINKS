"use client";

import React from "react";
import { AppBadge } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import type { AdminUserSubscriptionSummary } from "../../../types/admin.types";

export interface SubscriptionStatusBadgeProps {
  subscription?: AdminUserSubscriptionSummary | null;
}

export function SubscriptionStatusBadge({ subscription }: SubscriptionStatusBadgeProps) {
  const { locale } = useTranslation();
  const isAr = locale === "ar";
  const slug = subscription?.planSlug || "free";
  const source = subscription?.effectiveSource || "FREE";
  const planName = isAr ? (subscription?.planNameAr || "الباقة المجانية") : (subscription?.planNameEn || "Free");

  const variant =
    slug === "business"
      ? "primary"
      : slug === "pro"
      ? "success"
      : "neutral";

  const sourceLabel =
    source === "ADMIN_GRANT"
      ? (isAr ? "منحة إدارية" : "Admin Grant")
      : source === "MANUAL_ADMIN"
      ? (isAr ? "تحصيل يدوي" : "Manual Invoice")
      : source === "GATEWAY"
      ? (isAr ? "بوابة دفع" : "Gateway")
      : (isAr ? "مجاني" : "Free");

  return (
    <div className="flex items-center gap-1.5 flex-wrap">
      <AppBadge variant={variant} size="sm">{planName}</AppBadge>
      {slug !== "free" && (
        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-surface-container text-on-surface-variant border border-outline-variant/30 font-medium">
          {sourceLabel}
        </span>
      )}
      {subscription?.cancelAtPeriodEnd && (
        <span className="text-[10px] px-1.5 py-0.5 rounded-md bg-amber-500/15 text-amber-400 border border-amber-500/30 font-bold">
          {isAr ? "يلغى عند الانتهاء" : "Canceling"}
        </span>
      )}
    </div>
  );
}

export default SubscriptionStatusBadge;
