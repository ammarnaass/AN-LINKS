"use client";

import React, { useEffect } from "react";
import { X, Check, Sparkles } from "lucide-react";
import Link from "next/link";
import { getDictionary, getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";
import { PricingPlan } from "../types/pricing.types";
import { LiveSubscriptionPlan } from "@/shared/lib/pricing-calculator";
import { useUserCurrency } from "@/shared/currency/UserCurrencyProvider";
import { useSubscriptionCheckout } from "@/features/subscriptions";
import { CheckoutPaymentPanel } from "@/features/subscriptions";

export interface SubscriptionCheckoutModalProps {
  isOpen: boolean;
  onClose: () => void;
  plan: PricingPlan | null;
  initialBilling?: boolean;
  livePlans?: LiveSubscriptionPlan[];
  initialCurrencyCode?: string;
}

export function SubscriptionCheckoutModal({
  isOpen,
  onClose,
  plan,
  initialBilling = false,
  livePlans,
  initialCurrencyCode,
}: SubscriptionCheckoutModalProps) {
  const { locale, direction, t } = useTranslation();
  const { activeCurrency } = useUserCurrency();
  const dictPlans = getDictionary(locale).pricingPage.plans as Record<string, { name: string }>;
  const displayPlanName = plan ? (locale === "ar" ? plan.name : dictPlans[plan.id]?.name || plan.name) : "";

  const checkout = useSubscriptionCheckout({
    planSlug: plan?.id || "pro",
    initialYearly: initialBilling,
    initialLivePlans: livePlans,
    initialCurrencyCode: initialCurrencyCode || activeCurrency.code,
    locale,
  });

  useEscapeKey(isOpen, onClose);

  const { setIsSuccess, setErrorMessage } = checkout;
  useEffect(() => {
    if (isOpen) {
      setIsSuccess(false);
      setErrorMessage(null);
    }
  }, [isOpen, setIsSuccess, setErrorMessage]);

  if (!isOpen || !plan) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="subscription-checkout-modal-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="relative w-full max-w-lg rounded-3xl bg-surface-container-lowest border border-outline-variant/30 shadow-2xl p-6 sm:p-7 max-h-[92vh] overflow-y-auto">
        <button
          onClick={onClose}
          type="button"
          aria-label={t("pricingPage.modal.closeModal")}
          className="absolute top-5 end-5 p-2 rounded-full text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {checkout.isSuccess ? (
          <div className="py-6 text-center space-y-4">
            <div className="w-16 h-16 rounded-full bg-primary/20 text-primary mx-auto flex items-center justify-center border-2 border-primary animate-bounce">
              <Check className="w-8 h-8 stroke-[3]" />
            </div>
            <h3 id="subscription-checkout-modal-title" className="text-2xl font-black text-on-surface">
              {t("pricingPage.modal.successTitle")}
            </h3>
            <p className="text-sm text-on-surface-variant max-w-sm mx-auto">
              {t("pricingPage.modal.successDesc", { planName: displayPlanName })}
            </p>
            <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
              <Link
                href="/dashboard"
                onClick={onClose}
                className="px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-sm shadow-lg hover:brightness-110 text-center"
              >
                {t("pricingPage.modal.goToDashboard")}
              </Link>
              <Link
                href="/dashboard/settings?tab=subscription"
                onClick={onClose}
                className="px-6 py-3 rounded-xl bg-surface-container hover:bg-surface-container-high text-on-surface font-semibold text-sm text-center"
              >
                {t("pricingPage.modal.manageBilling")}
              </Link>
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div>
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-bold mb-1.5">
                <Sparkles className="w-3.5 h-3.5" />
                <span>{t("pricingPage.modal.completeSubscription")}</span>
              </div>
              <h3 id="subscription-checkout-modal-title" className="text-2xl font-black text-on-surface">{displayPlanName}</h3>
            </div>

            <CheckoutPaymentPanel checkout={checkout} />
          </div>
        )}
      </div>
    </div>
  );
}
