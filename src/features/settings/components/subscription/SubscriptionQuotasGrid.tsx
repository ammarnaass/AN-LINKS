"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { isUnlimitedQuota } from "@/shared/types/subscription.types";
import { QuotasDTO } from "../../types/settings-billing.types";

interface SubscriptionQuotasGridProps {
  quotas?: QuotasDTO;
}

export function SubscriptionQuotasGrid({ quotas }: SubscriptionQuotasGridProps) {
  const { t, locale } = useTranslation();
  const isAr = locale === "ar";
  const linksUsed = quotas?.links.used ?? 0;
  const linksMax = quotas?.links.max ?? 15;
  const unlimitedLinks = isUnlimitedQuota(linksMax);
  const linksPercent = unlimitedLinks ? 12 : Math.min(100, Math.round((linksUsed / Math.max(1, linksMax)) * 100));

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
      <div className="p-4 bg-surface-container rounded-xl space-y-2 border border-outline-variant/20">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{t("settings.quotasActiveLinks")}</span>
          <span className="font-mono text-primary font-bold">
            {linksUsed} / {unlimitedLinks ? "∞" : linksMax}
          </span>
        </div>
        <div className="w-full bg-surface-container-lowest h-1.5 rounded-full overflow-hidden">
          <div className="bg-primary h-full rounded-full transition-all" style={{ width: `${linksPercent}%` }} />
        </div>
        <span className="text-[10px] text-outline block">
          {unlimitedLinks
            ? (isAr ? "عدد روابط غير محدود" : "Unlimited links available")
            : linksPercent >= 100
            ? t("settings.quotasMaxUsed")
            : t("settings.quotasRemaining", { count: Math.max(0, linksMax - linksUsed) })}
        </span>
      </div>

      <div className="p-4 bg-surface-container rounded-xl space-y-2 border border-outline-variant/20">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{t("settings.quotasCustomDomain")}</span>
          <span className={`font-mono font-bold text-xs ${quotas?.customDomain ? "text-primary" : "text-on-surface-variant"}`}>
            {quotas?.customDomain ? t("settings.quotasAvailable") : t("settings.quotasUnsupported")}
          </span>
        </div>
        <div className="w-full bg-surface-container-lowest h-1.5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${quotas?.customDomain ? "bg-primary" : "bg-outline-variant"}`}
            style={{ width: quotas?.customDomain ? "100%" : "0%" }}
          />
        </div>
        <span className="text-[10px] text-outline block">
          {quotas?.customDomain ? t("settings.quotasDomainHintYes") : t("settings.quotasDomainHintNo")}
        </span>
      </div>

      <div className="p-4 bg-surface-container rounded-xl space-y-2 border border-outline-variant/20">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{t("settings.quotasRemoveBranding")}</span>
          <span className={`font-mono font-bold text-xs ${quotas?.removeBranding ? "text-primary" : "text-on-surface-variant"}`}>
            {quotas?.removeBranding ? t("settings.quotasAvailable") : t("settings.quotasUnsupported")}
          </span>
        </div>
        <div className="w-full bg-surface-container-lowest h-1.5 rounded-full overflow-hidden">
          <div
            className={`h-full rounded-full ${quotas?.removeBranding ? "bg-tertiary" : "bg-outline-variant"}`}
            style={{ width: quotas?.removeBranding ? "100%" : "0%" }}
          />
        </div>
        <span className="text-[10px] text-outline block">
          {quotas?.removeBranding ? t("settings.quotasBrandingHintYes") : t("settings.quotasBrandingHintNo")}
        </span>
      </div>

      <div className="p-4 bg-surface-container rounded-xl space-y-2 border border-outline-variant/20">
        <div className="flex items-center justify-between text-xs text-on-surface-variant">
          <span>{isAr ? "عمولة المتجر والمزايا" : "Store Fee & AI/Webhooks"}</span>
          <span className="font-mono font-bold text-xs text-primary">
            {quotas?.storeCommissionRate ?? 5}%
          </span>
        </div>
        <span className="text-[10px] text-outline block">
          AI Copilot: {quotas?.allowAiCopilot ? "✓" : "✕"} · Webhooks: {quotas?.allowOutgoingWebhooks ? "✓" : "✕"}
        </span>
      </div>
    </div>
  );
}
