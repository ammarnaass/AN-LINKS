"use client";

import React from "react";
import Link from "next/link";
import { Check, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

export function CheckoutAuthRequiredCard({
  planId,
  planName,
  isYearly,
}: {
  planId: string;
  planName: string;
  isYearly: boolean;
}) {
  const { t } = useTranslation();
  const callback = `/checkout?plan=${planId}&billing=${isYearly ? "yearly" : "monthly"}`;

  return (
    <div className="max-w-md mx-auto my-16 p-8 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4 shadow-xl">
      <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
        <Sparkles className="w-6 h-6" />
      </div>
      <h2 className="text-xl font-black text-on-surface">{t("checkout.signInRequiredTitle")}</h2>
      <p className="text-xs text-on-surface-variant">{t("checkout.signInRequiredDesc", { planName })}</p>
      <Link
        href={`/login?callbackUrl=${encodeURIComponent(callback)}`}
        className="block w-full py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:brightness-110"
      >
        {t("checkout.signInToContinue")}
      </Link>
    </div>
  );
}

export function CheckoutSuccessCard({ planName }: { planName: string }) {
  const { t } = useTranslation();

  return (
    <div className="max-w-lg mx-auto my-16 p-8 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4 shadow-2xl">
      <div className="w-16 h-16 rounded-full bg-primary/20 text-primary mx-auto flex items-center justify-center border-2 border-primary">
        <Check className="w-8 h-8 stroke-[3]" />
      </div>
      <h2 className="text-2xl font-black text-on-surface">{t("checkout.activatedTitle")}</h2>
      <p className="text-sm text-on-surface-variant">{t("checkout.activatedDesc", { planName })}</p>
      <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
        <Link href="/dashboard" className="px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:brightness-110">
          {t("checkout.goToDashboard")}
        </Link>
        <Link
          href="/dashboard/settings?tab=subscription"
          className="px-6 py-3 rounded-xl bg-surface-container-high text-on-surface font-semibold text-xs hover:bg-surface-container-highest"
        >
          {t("checkout.manageSubscription")}
        </Link>
      </div>
    </div>
  );
}
