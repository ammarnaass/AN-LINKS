"use client";

import React from "react";
import { AdminSubscriptionPlanItem } from "../../../../types/admin.types";
import { isUnlimitedQuota } from "@/shared/types/subscription.types";
import { AppCard, AppBadge } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { convertMoney, resolveCurrencySymbol } from "@/shared/lib/money";
import { localizePlanBadge } from "@/shared/i18n/utils/accent-contrast";
import { Sparkles, Link as LinkIcon, Check, X as XIcon, Percent, Edit2, Trash2 } from "lucide-react";

export interface PlanPricingCardProps {
  plan: AdminSubscriptionPlanItem;
  cycle: "MONTHLY" | "YEARLY";
  isDeleting: boolean;
  onEdit: (plan: AdminSubscriptionPlanItem) => void;
  onDelete: (id: string, name: string) => void;
}

export function PlanPricingCard({ plan, cycle, isDeleting, onEdit, onDelete }: PlanPricingCardProps) {
  const { t, locale } = useTranslation();
  const { baseCurrency, currencies } = useUserCurrency();
  const baseCode = baseCurrency.code;
  const cyclePrices = (plan.prices || []).filter((p) => p.billingCycle === cycle && p.isActive !== false);
  const rateMap: Record<string, number> = { USD: 1 };
  for (const c of currencies) {
    if (c.exchangeRateToUSD > 0) rateMap[c.code.toUpperCase()] = c.exchangeRateToUSD;
  }
  const usdAmount = cyclePrices.find((p) => p.currency === "USD")?.amount ?? cyclePrices[0]?.amount ?? 0;
  const primaryEntry = cyclePrices.find((p) => p.currency === baseCode);
  const primaryCode = baseCode;
  const primaryAmount = primaryEntry
    ? primaryEntry.amount
    : convertMoney({ amount: usdAmount, fromCurrency: "USD", toCurrency: baseCode, rates: rateMap });
  const primarySpec = currencies.find((c) => c.code === primaryCode);
  const primaryCurrencyLabel = primarySpec ? resolveCurrencySymbol(primarySpec, locale) : primaryCode;
  const secondaryCode = primaryCode === "USD" ? "SAR" : "USD";
  const secondaryExplicit = cyclePrices.find((p) => p.currency === secondaryCode)?.amount;
  const secondaryPrice =
    secondaryExplicit !== undefined
      ? secondaryExplicit
      : convertMoney({ amount: primaryAmount, fromCurrency: primaryCode, toCurrency: secondaryCode, rates: rateMap });
  const quotas = plan.quotas || {
    maxLinks: 15, maxSocials: 4, allowCustomDomain: false, allowRemoveBranding: false,
    allowAdvancedThemes: false, allowDetailedAnalytics: false,
    allowPrioritySupport: false, customCssAllowed: false, storeCommissionRate: 5,
  };
  const displayName = locale === "ar" ? plan.nameAr : plan.nameEn || plan.nameAr;
  const localizedBadge = locale === "ar"
    ? localizePlanBadge(plan.badgeAr, locale)
    : (plan.badgeEn || localizePlanBadge(plan.badgeAr, locale));
  const localizedDescription = locale === "ar" ? (plan.descriptionAr || "") : (plan.descriptionEn || "");

  return (
    <AppCard className={`p-5 bg-surface-container-low border flex flex-col justify-between hover:shadow-md transition-all ${localizedBadge ? "border-primary/40 shadow-xs" : "border-outline-variant/30"}`}>
      <div className="space-y-4">
        <div>
          <div className="flex items-start justify-between gap-2 mb-1.5">
            <h4 className="font-bold text-base text-on-surface">{displayName}</h4>
            <div className="flex flex-col items-end gap-1">
              {localizedBadge && (
                <AppBadge variant="primary" size="sm"><Sparkles className="w-3 h-3 me-1 inline" />{localizedBadge}</AppBadge>
              )}
              <AppBadge variant={plan.isActive ? "success" : "neutral"} size="sm">
                {plan.isActive ? t("admin.financials.plans.active") : t("admin.financials.plans.disabled")}
              </AppBadge>
            </div>
          </div>
          <span className="text-xs font-mono text-on-surface-variant">{plan.nameEn} ({plan.slug})</span>
          {localizedDescription && <p className="text-xs text-on-surface-variant mt-2 leading-relaxed">{localizedDescription}</p>}
        </div>

        <div className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 space-y-1">
          <div className="flex items-baseline gap-1 text-on-surface">
            <span className="text-2xl font-extrabold font-mono">{primaryAmount}</span>
            <span className="text-xs font-bold">{primaryCurrencyLabel}</span>
            <span className="text-[11px] text-on-surface-variant">
              / {cycle === "MONTHLY" ? t("admin.financials.plans.perMonth") : t("admin.financials.plans.perYear")}
            </span>
          </div>
          {secondaryCode === "USD" ? (
            <div className="text-[11px] font-mono text-on-surface-variant">
              {t("admin.financials.plans.usdApprox").replace("{amount}", String(secondaryPrice))}
            </div>
          ) : (
            <div className="text-[11px] font-mono text-on-surface-variant">
              {secondaryPrice} {secondaryCode}
            </div>
          )}
        </div>

        <div className="space-y-2 pt-1 text-xs">
          <div className="flex items-center gap-2 text-on-surface">
            <LinkIcon className="w-3.5 h-3.5 text-primary flex-shrink-0" />
            <span>
              {isUnlimitedQuota(quotas.maxLinks)
                ? t("admin.financials.plans.unlimitedLinks")
                : t("admin.financials.plans.upToLinks").replace("{count}", String(quotas.maxLinks))}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {quotas.allowCustomDomain ? <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" /> : <XIcon className="w-3.5 h-3.5 text-outline flex-shrink-0" />}
            <span className={quotas.allowCustomDomain ? "text-on-surface font-medium" : "text-on-surface-variant line-through opacity-70"}>
              {t("admin.financials.plans.customDomain")}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {quotas.allowRemoveBranding ? <Check className="w-3.5 h-3.5 text-emerald-400 flex-shrink-0" /> : <XIcon className="w-3.5 h-3.5 text-outline flex-shrink-0" />}
            <span className={quotas.allowRemoveBranding ? "text-on-surface font-medium" : "text-on-surface-variant line-through opacity-70"}>
              {t("admin.financials.plans.removeBranding")}
            </span>
          </div>
          <div className="flex items-center gap-2 text-on-surface">
            <Percent className="w-3.5 h-3.5 text-amber-400 flex-shrink-0" />
            <span>{t("admin.financials.plans.storeCommission").replace("{rate}", String(quotas.storeCommissionRate))}</span>
          </div>
        </div>
      </div>

      <div className="pt-4 mt-4 border-t border-outline-variant/20 flex items-center justify-between gap-2">
        <button type="button" onClick={() => onEdit(plan)} className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-primary hover:bg-primary/10 transition-colors cursor-pointer">
          <Edit2 className="w-3.5 h-3.5" /><span>{t("admin.financials.plans.editPlan")}</span>
        </button>
        <button type="button" disabled={isDeleting} onClick={() => onDelete(plan.id, displayName)} className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-semibold text-error hover:bg-error/10 transition-colors cursor-pointer disabled:opacity-50" aria-label={t("admin.financials.plans.archiveDeleteAria")}>
          <Trash2 className="w-3.5 h-3.5" /><span>{isDeleting ? "..." : t("admin.financials.plans.archiveDeleteBtn")}</span>
        </button>
      </div>
    </AppCard>
  );
}
