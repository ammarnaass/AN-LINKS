"use client";

import React, { useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { toIntlLocale, useTranslation } from "@/shared/i18n";
import { localizePlanBadge } from "@/shared/i18n/utils/accent-contrast";
import { ConfirmActionModal } from "@/shared/ui";
import { SubscriptionDTO } from "../../hooks/useSettingsSubscription";

interface SubscriptionActivePlanCardProps {
  sub: SubscriptionDTO | null;
  onCancel: () => Promise<void>;
}

export function SubscriptionActivePlanCard({
  sub,
  onCancel,
}: SubscriptionActivePlanCardProps) {
  const { t, locale } = useTranslation();
  const [isCancelling, setIsCancelling] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const isSubscribed = sub?.isSubscribed ?? false;
  const plan = sub?.plan;

  const handleCancel = async () => {
    setIsCancelling(true);
    try {
      await onCancel();
      setIsConfirmOpen(false);
    } finally {
      setIsCancelling(false);
    }
  };

  const planName =
    locale === "ar"
      ? plan?.nameAr || t("plan.freePlanName")
      : plan?.nameEn || t("plan.freePlanName");

  const localizedBadge = localizePlanBadge(plan?.badgeAr, locale);

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-5 shadow-xl border border-outline-variant/30 flex flex-col justify-between">
      <div className="flex items-start justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded text-xs font-bold ${
                isSubscribed ? "bg-primary/20 text-primary" : "bg-surface-container-high text-on-surface-variant"
              }`}
            >
              {isSubscribed ? t("settings.activePlanBadge") : t("settings.defaultPlanBadge")}
            </span>
            {localizedBadge && (
              <span className="text-tertiary text-xs font-mono">{localizedBadge}</span>
            )}
          </div>

          <h2 className="text-xl font-bold text-on-surface">{planName}</h2>

          <p className="text-xs text-on-surface-variant">
            {isSubscribed && sub?.currentPeriodEnd ? (
              <>
                {t("settings.nextRenewalBefore")}{" "}
                <strong className="text-on-surface font-mono">
                  {new Date(sub.currentPeriodEnd).toLocaleDateString(toIntlLocale(locale))}
                </strong>{" "}
                {t("settings.nextRenewalPrice")}{" "}
                <span className="font-mono text-primary font-bold">
                  {sub.amountPaid.toFixed(2)} {sub.currency}
                </span>
              </>
            ) : (
              t("settings.freePlanNotice")
            )}
          </p>

          {sub?.cancelAtPeriodEnd && (
            <p className="text-xs text-secondary font-semibold pt-1">
              {t("settings.cancelScheduledNotice")}
            </p>
          )}
        </div>

        <Link
          href="/pricing"
          className="px-4 py-2 rounded-xl bg-surface-container-highest hover:bg-surface-container-high text-on-surface text-xs font-bold border border-outline-variant/25 flex items-center gap-1.5 transition-all shadow-md shrink-0"
        >
          <span>{t("settings.upgradePlan")}</span>
          <ArrowLeft className="w-3.5 h-3.5 ltr:rotate-180" />
        </Link>
      </div>

      {isSubscribed && sub?.billingCycle !== "LIFETIME" && !sub?.cancelAtPeriodEnd && (
        <div className="pt-2 border-t border-outline-variant/10">
          <button
            type="button"
            disabled={isCancelling}
            onClick={() => setIsConfirmOpen(true)}
            className="text-xs text-error hover:underline transition disabled:opacity-50 cursor-pointer"
          >
            {isCancelling ? t("settings.cancelling") : t("settings.cancelAutoRenew")}
          </button>
        </div>
      )}

      <ConfirmActionModal
        isOpen={isConfirmOpen}
        title={t("settings.cancelSubConfirmTitle")}
        description={t("settings.cancelSubConfirmDesc")}
        confirmLabel={t("settings.cancelAutoRenew")}
        isLoading={isCancelling}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleCancel}
      />
    </div>
  );
}
