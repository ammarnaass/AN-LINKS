"use client";

import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, Loader2, Sparkles } from "lucide-react";
import { BrandLogo, ThemeToggle } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { useCurrentUser, UserNavDropdown } from "@/features/auth";
import { PRICING_PLANS } from "@/features/landing";
import { useSubscriptionCheckout } from "../hooks/useSubscriptionCheckout";
import { CheckoutPaymentPanel } from "./CheckoutPaymentPanel";

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { locale } = useTranslation();
  const isAr = locale === "ar";
  const { isAuthenticated, isLoading } = useCurrentUser();
  const planParam = (searchParams.get("plan") || "pro").trim().toLowerCase();
  const billingParam = (searchParams.get("billing") || searchParams.get("cycle") || "").toLowerCase();
  const matchedPlan = PRICING_PLANS.find((p) => p.id === planParam && p.priceMonthly > 0) || PRICING_PLANS[1];

  const checkout = useSubscriptionCheckout({
    planSlug: matchedPlan.id,
    initialYearly: billingParam === "yearly",
    locale,
  });

  if (isLoading) {
    return (
      <div className="min-h-[50vh] flex items-center justify-center text-xs font-bold text-on-surface-variant">
        <Loader2 className="w-6 h-6 animate-spin text-primary me-2" />
        <span>{isAr ? "جارٍ التحميل..." : "Loading..."}</span>
      </div>
    );
  }

  if (!isAuthenticated) {
    const callback = `/checkout?plan=${matchedPlan.id}&billing=${checkout.isYearly ? "yearly" : "monthly"}`;
    return (
      <div className="max-w-md mx-auto my-16 p-8 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4 shadow-xl">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
          <Sparkles className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-black text-on-surface">
          {isAr ? "تسجيل الدخول مطلوب للمتابعة" : "Sign in required to continue"}
        </h2>
        <p className="text-xs text-on-surface-variant">
          {isAr
            ? `يُرجى تسجيل الدخول لربط خطة ${matchedPlan.name} بحسابك.`
            : "Please sign in to link this subscription plan to your account."}
        </p>
        <Link
          href={`/login?callbackUrl=${encodeURIComponent(callback)}`}
          className="block w-full py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:brightness-110"
        >
          {isAr ? "تسجيل الدخول للمتابعة" : "Sign in to continue"}
        </Link>
      </div>
    );
  }

  if (checkout.isSuccess) {
    return (
      <div className="max-w-lg mx-auto my-16 p-8 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-primary/20 text-primary mx-auto flex items-center justify-center border-2 border-primary">
          <Check className="w-8 h-8 stroke-[3]" />
        </div>
        <h2 className="text-2xl font-black text-on-surface">
          {isAr ? "تم تفعيل اشتراكك بنجاح! 🎉" : "Subscription activated! 🎉"}
        </h2>
        <p className="text-sm text-on-surface-variant">
          {isAr ? (
            <>
              تم ترقية حسابك إلى خطة <strong className="text-primary font-bold">{matchedPlan.name}</strong> فوراً.
            </>
          ) : (
            "Your account has been upgraded immediately."
          )}
        </p>
        <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            href="/dashboard"
            className="px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:brightness-110"
          >
            {isAr ? "الانتقال إلى لوحة التحكم" : "Go to Dashboard"}
          </Link>
          <Link
            href="/dashboard/settings?tab=subscription"
            className="px-6 py-3 rounded-xl bg-surface-container-high text-on-surface font-semibold text-xs hover:bg-surface-container-highest"
          >
            {isAr ? "إدارة الاشتراك والفواتير" : "Manage Subscription & Invoices"}
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto px-4 py-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
      <div className="lg:col-span-5 rounded-3xl p-6 sm:p-7 bg-surface-container-low border border-outline-variant/30 space-y-5 shadow-md">
        <div>
          <span className="text-xs font-bold text-primary">{matchedPlan.tag}</span>
          <h2 className="text-2xl font-black text-on-surface mt-1">{matchedPlan.name}</h2>
          <p className="text-xs text-on-surface-variant mt-1.5 leading-relaxed">{matchedPlan.description}</p>
        </div>

        <div className="pt-2 pb-4 border-b border-outline-variant/15 flex items-baseline gap-2">
          <span className="text-4xl font-black text-on-surface font-mono">
            {checkout.breakdown.totalWithVat}
          </span>
          <span className="text-xs text-on-surface-variant">
            {checkout.activeCurrency.symbol} / {checkout.isYearly ? (isAr ? "سنوياً" : "yearly") : (isAr ? "شهرياً" : "monthly")}
          </span>
        </div>

        <ul className="space-y-2 text-xs text-on-surface-variant">
          {matchedPlan.features.map((feat, idx) => (
            <li key={idx} className="flex items-start gap-2">
              <div className="w-4 h-4 rounded-full bg-primary/15 text-primary flex items-center justify-center shrink-0 mt-0.5">
                <Check className="w-2.5 h-2.5 stroke-[3]" />
              </div>
              <span className="leading-snug text-on-surface">{feat}</span>
            </li>
          ))}
        </ul>
      </div>

      <div className="lg:col-span-7 rounded-3xl p-6 sm:p-7 bg-surface-container border border-outline-variant/30 shadow-xl">
        <CheckoutPaymentPanel checkout={checkout} />
      </div>
    </div>
  );
}

export function CheckoutPageClient() {
  const { locale, direction, isRtl } = useTranslation();
  const isAr = locale === "ar";
  const BackIcon = isRtl ? ArrowRight : ArrowLeft;

  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-cairo" dir={direction}>
      <header className="h-20 w-full border-b border-outline-variant/15 px-6 lg:px-12 flex items-center justify-between bg-surface-container-lowest/80 backdrop-blur-xl">
        <div className="flex items-center gap-6">
          <BrandLogo href="/" variant="full" size="md" />
          <Link
            href="/pricing"
            className="text-xs font-bold text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1"
          >
            <BackIcon className="w-3.5 h-3.5" />
            <span>{isAr ? "العودة لجدول الأسعار" : "Back to Pricing"}</span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <UserNavDropdown />
        </div>
      </header>
      <main className="flex-1">
        <Suspense
          fallback={
            <div className="p-12 text-center text-xs text-on-surface-variant">
              {isAr ? "جارٍ التحميل..." : "Loading..."}
            </div>
          }
        >
          <CheckoutContent />
        </Suspense>
      </main>
    </div>
  );
}
