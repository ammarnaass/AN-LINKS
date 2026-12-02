"use client";

import React, { useEffect, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";
import { ArrowRight, Check, ShieldCheck, Sparkles, Loader2, ChevronLeft, Globe } from "lucide-react";
import { BrandLogo, ThemeToggle } from "@/shared/ui";
import { useCurrentUser, UserNavDropdown } from "@/features/auth";
import { PRICING_PLANS, calculatePrice } from "@/features/landing";

const PAYMENT_GATEWAYS = [
  { id: "mada", name: "مدى (Mada)", badge: "الأسرع في السعودية", icon: "💳" },
  { id: "apple_pay", name: "Apple Pay", badge: "دفع بلمسة واحدة", icon: "🍏" },
  { id: "stc_pay", name: "STC Pay", icon: "📱" },
  { id: "stripe", name: "بطاقة ائتمانية / Visa & MC", icon: "💳" },
  { id: "tamara", name: "تمارا (4 دفعات)", badge: "بدون فوائد", icon: "✨" },
  { id: "tabby", name: "تابي (4 دفعات)", badge: "بدون رسوم", icon: "🛍️" },
];

const CURRENCIES = [
  { code: "SAR", symbol: "ر.س", rate: 3.7508, flag: "🇸🇦" },
  { code: "AED", symbol: "د.إ", rate: 3.6725, flag: "🇦🇪" },
  { code: "USD", symbol: "$", rate: 1.0, flag: "🇺🇸" },
  { code: "KWD", symbol: "د.ك", rate: 0.3075, flag: "🇰🇼" },
  { code: "EGP", symbol: "ج.م", rate: 50.25, flag: "🇪🇬" },
  { code: "EUR", symbol: "€", rate: 0.955, flag: "🇪🇺" },
];

function CheckoutContent() {
  const searchParams = useSearchParams();
  const { isAuthenticated, isLoading } = useCurrentUser();
  const planParam = (searchParams.get("plan") || "pro").trim().toLowerCase();
  const billingParam = searchParams.get("billing");

  const [isYearly, setIsYearly] = useState(billingParam === "yearly");
  const [selectedGateway, setSelectedGateway] = useState("mada");
  const [selectedCurrencyCode, setSelectedCurrencyCode] = useState("SAR");
  const [liveCurrencies, setLiveCurrencies] = useState(CURRENCIES);
  const [livePlans, setLivePlans] = useState<Array<{ slug: string; nameAr: string; priceMonthlyUSD?: number; priceYearlyUSD?: number }>>([]);
  const [couponCode, setCouponCode] = useState("");
  const [couponPercentOff, setCouponPercentOff] = useState(0);
  const [couponStatusMsg, setCouponStatusMsg] = useState<string | null>(null);
  const [isValidatingCoupon, setIsValidatingCoupon] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/subscriptions/plans").then((r) => (r.ok ? r.json() : null)).catch(() => null),
      fetch("/api/currencies").then((r) => (r.ok ? r.json() : null)).catch(() => null),
    ]).then(([plansJson, currJson]) => {
      if (!active) return;
      if (plansJson?.success && Array.isArray(plansJson.plans)) {
        setLivePlans(plansJson.plans);
      }
      if (currJson?.success && Array.isArray(currJson.currencies) && currJson.currencies.length > 0) {
        const mapped = currJson.currencies.map((c: { code: string; symbol: string; exchangeRateToUSD: number }) => {
          const fallback = CURRENCIES.find((f) => f.code === c.code);
          return {
            code: c.code,
            symbol: c.symbol || fallback?.symbol || c.code,
            rate: Number(c.exchangeRateToUSD) > 0 ? Number(c.exchangeRateToUSD) : fallback?.rate || 1,
            flag: fallback?.flag || "💱",
          };
        });
        setLiveCurrencies(mapped);
        if (currJson.detectedCurrency && mapped.some((m: { code: string }) => m.code === currJson.detectedCurrency)) {
          setSelectedCurrencyCode(currJson.detectedCurrency);
        }
      }
    });
    return () => {
      active = false;
    };
  }, []);

  const matchedPlan = PRICING_PLANS.find((p) => p.id === planParam && p.priceMonthly > 0) || PRICING_PLANS[1];
  const matchedLive = livePlans.find((p) => p.slug === matchedPlan.id);
  const activeCurrency = liveCurrencies.find((c) => c.code === selectedCurrencyCode) || liveCurrencies[0];

  const monthlyUSD = typeof matchedLive?.priceMonthlyUSD === "number" && matchedLive.priceMonthlyUSD > 0
    ? matchedLive.priceMonthlyUSD
    : calculatePrice(matchedPlan, false);
  const yearlyMonthlyUSD = typeof matchedLive?.priceYearlyUSD === "number" && matchedLive.priceYearlyUSD > 0
    ? Math.round((matchedLive.priceYearlyUSD / 12) * 100) / 100
    : calculatePrice(matchedPlan, true);
  const baseUSD = isYearly
    ? (typeof matchedLive?.priceYearlyUSD === "number" && matchedLive.priceYearlyUSD > 0 ? matchedLive.priceYearlyUSD : yearlyMonthlyUSD * 12)
    : monthlyUSD;

  const currentSubtotal = Math.round(baseUSD * activeCurrency.rate * 100) / 100;
  const couponDiscount = couponPercentOff > 0 ? Math.round(currentSubtotal * (couponPercentOff / 100) * 100) / 100 : 0;
  const discountedSubtotal = Math.max(0, Math.round((currentSubtotal - couponDiscount) * 100) / 100);
  const vatAmount = Math.round(discountedSubtotal * 0.15 * 100) / 100;
  const currentPrice = Math.round((discountedSubtotal + vatAmount) * 100) / 100;
  const monthlyConverted = Math.round(monthlyUSD * activeCurrency.rate * 100) / 100;
  const yearlyMonthlyConverted = Math.round(yearlyMonthlyUSD * activeCurrency.rate * 100) / 100;

  const handleValidateCoupon = async () => {
    const clean = couponCode.trim().toUpperCase();
    if (!clean) return;
    setIsValidatingCoupon(true);
    setCouponStatusMsg(null);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/subscriptions/validate-coupon", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: clean, planSlug: matchedPlan.id, amount: currentSubtotal }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.valid) {
        setCouponPercentOff(0);
        setCouponStatusMsg(json.error || "كود الخصم غير صالح");
        return;
      }
      const pct = Number(json.discountPercentage || json.coupon?.discountPercentage || 0);
      setCouponPercentOff(Number.isFinite(pct) && pct > 0 ? pct : 0);
      setCouponStatusMsg(pct > 0 ? `تم تطبيق خصم ${pct}% بنجاح` : "تم التحقق من الكوبون");
    } catch {
      setCouponStatusMsg("تعذر التحقق من الكوبون");
    } finally {
      setIsValidatingCoupon(false);
    }
  };

  if (isLoading) {
    return <div className="min-h-[50vh] flex items-center justify-center text-xs font-bold text-on-surface-variant"><Loader2 className="w-6 h-6 animate-spin text-primary ml-2" /> جارٍ التحميل...</div>;
  }

  if (!isAuthenticated) {
    const callback = `/checkout?plan=${matchedPlan.id}&billing=${isYearly ? "yearly" : "monthly"}`;
    return (
      <div className="max-w-md mx-auto my-16 p-8 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4 shadow-xl">
        <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary mx-auto flex items-center justify-center">
          <Sparkles className="w-6 h-6" />
        </div>
        <h2 className="text-xl font-black text-on-surface">تسجيل الدخول مطلوب للمتابعة</h2>
        <p className="text-xs text-on-surface-variant">يُرجى تسجيل الدخول لربط خطة {matchedPlan.name} بحسابك.</p>
        <Link href={`/login?callbackUrl=${encodeURIComponent(callback)}`} className="block w-full py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:brightness-110">
          تسجيل الدخول للمتابعة
        </Link>
      </div>
    );
  }

  const handleCheckout = async () => {
    setIsSubmitting(true);
    setErrorMessage(null);
    try {
      const res = await fetch("/api/subscriptions/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          planSlug: matchedPlan.id,
          billingCycle: isYearly ? "YEARLY" : "MONTHLY",
          gatewayCode: selectedGateway,
          currency: activeCurrency.code,
          couponCode: couponCode.trim() || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "فشل إتمام طلب الاشتراك");
      if (!data.activated && (data.redirectUrl || data.checkoutUrl)) {
        window.location.href = data.redirectUrl || data.checkoutUrl;
        return;
      }
      if (data.activated || data.success) setIsSuccess(true);
    } catch (err: any) {
      setErrorMessage(err.message || "حدث خطأ غير متوقع أثناء الدفع");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isSuccess) {
    return (
      <div className="max-w-lg mx-auto my-16 p-8 rounded-3xl bg-surface-container border border-outline-variant/30 text-center space-y-4 shadow-2xl">
        <div className="w-16 h-16 rounded-full bg-primary/20 text-primary mx-auto flex items-center justify-center border-2 border-primary">
          <Check className="w-8 h-8 stroke-[3]" />
        </div>
        <h2 className="text-2xl font-black text-on-surface">تم تفعيل اشتراكك بنجاح! 🎉</h2>
        <p className="text-sm text-on-surface-variant">
          تم ترقية حسابك إلى خطة <strong className="text-primary font-bold">{matchedPlan.name}</strong> فوراً.
        </p>
        <div className="pt-4 flex flex-col sm:flex-row gap-3 justify-center">
          <Link href="/dashboard" className="px-6 py-3 rounded-xl bg-primary text-on-primary font-bold text-xs shadow-lg hover:brightness-110">
            الانتقال إلى لوحة التحكم
          </Link>
          <Link href="/dashboard/settings?tab=subscription" className="px-6 py-3 rounded-xl bg-surface-container-high text-on-surface font-semibold text-xs hover:bg-surface-container-highest">
            إدارة الاشتراك والفواتير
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
          <span className="text-4xl font-black text-on-surface font-mono">{currentPrice}</span>
          <span className="text-xs text-on-surface-variant">{activeCurrency.symbol} / {isYearly ? "سنوياً" : "شهرياً"}</span>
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

      <div className="lg:col-span-7 rounded-3xl p-6 sm:p-7 bg-surface-container border border-outline-variant/30 space-y-4 shadow-xl">
        <div className="flex items-center justify-between pb-2 border-b border-outline-variant/15">
          <h3 className="text-lg font-black text-on-surface">إعدادات الدفع والفاتورة</h3>
          <div className="flex items-center gap-1.5 bg-surface-container-high px-2.5 py-1 rounded-xl border border-outline-variant/30 text-xs">
            <Globe className="w-3.5 h-3.5 text-primary" />
            <select value={selectedCurrencyCode} onChange={(e) => setSelectedCurrencyCode(e.target.value)} className="bg-transparent font-bold text-on-surface text-xs focus:outline-none cursor-pointer">
              {liveCurrencies.map((c) => (
                <option key={c.code} value={c.code} className="bg-surface text-on-surface">
                  {c.flag} {c.code} ({c.symbol})
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="p-1 rounded-2xl bg-surface-container-high flex gap-1">
          <button type="button" onClick={() => setIsYearly(false)} className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all ${!isYearly ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant"}`}>
            دفع شهري ({monthlyConverted} {activeCurrency.symbol})
          </button>
          <button type="button" onClick={() => setIsYearly(true)} className={`flex-1 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${isYearly ? "bg-surface text-primary shadow-sm" : "text-on-surface-variant"}`}>
            <span>دفع سنوي ({yearlyMonthlyConverted} {activeCurrency.symbol})</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-md bg-primary/20 text-primary font-black">وفر 20%</span>
          </button>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-on-surface block">اختر وسيلة الدفع المفضلة:</label>
          <div className="grid grid-cols-2 gap-2">
            {PAYMENT_GATEWAYS.map((gw) => (
              <button key={gw.id} type="button" onClick={() => setSelectedGateway(gw.id)} className={`flex items-center gap-2 p-2.5 rounded-xl border text-right transition-all cursor-pointer ${selectedGateway === gw.id ? "border-primary bg-primary/10 text-primary ring-1 ring-primary shadow-xs" : "border-outline-variant/30 bg-surface-container-low hover:bg-surface-container text-on-surface"}`}>
                <span className="text-base">{gw.icon}</span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold truncate">{gw.name}</div>
                  {gw.badge && <div className="text-[10px] text-primary font-semibold">{gw.badge}</div>}
                </div>
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-on-surface block">كوبون الخصم (اختياري):</label>
          <div className="flex gap-2">
            <input
              type="text"
              placeholder="كود الخصم مثل SAUDI2026"
              value={couponCode}
              onChange={(e) => {
                setCouponCode(e.target.value.toUpperCase());
                setCouponPercentOff(0);
                setCouponStatusMsg(null);
              }}
              className="flex-1 px-3.5 py-2 rounded-xl border border-outline-variant/30 bg-surface text-on-surface text-xs focus:outline-none focus:border-primary font-mono"
            />
            <button
              type="button"
              disabled={isValidatingCoupon || !couponCode.trim()}
              onClick={handleValidateCoupon}
              className="px-4 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container-highest text-xs font-bold text-primary border border-outline-variant/30 cursor-pointer disabled:opacity-50"
            >
              {isValidatingCoupon ? "تحقق..." : "تطبيق"}
            </button>
          </div>
          {couponStatusMsg && (
            <p className={`text-[11px] font-semibold ${couponPercentOff > 0 ? "text-emerald-400" : "text-error"}`}>
              {couponStatusMsg}
            </p>
          )}
        </div>

        <div className="p-3.5 rounded-2xl bg-surface-container-low border border-outline-variant/25 space-y-1.5 text-xs">
          <div className="flex justify-between text-on-surface-variant">
            <span>قيمة الباقة الأساسية:</span>
            <span className="font-mono">{currentSubtotal} {activeCurrency.symbol}</span>
          </div>
          {couponDiscount > 0 && (
            <div className="flex justify-between text-emerald-400">
              <span>خصم الكوبون ({couponPercentOff}%):</span>
              <span className="font-mono">-{couponDiscount} {activeCurrency.symbol}</span>
            </div>
          )}
          <div className="flex justify-between text-on-surface-variant">
            <span>ضريبة القيمة المضافة (15% VAT):</span>
            <span className="font-mono">{vatAmount} {activeCurrency.symbol}</span>
          </div>
          <div className="pt-1.5 border-t border-outline-variant/20 flex justify-between font-black text-on-surface">
            <span>الإجمالي شامل الضريبة:</span>
            <span className="font-mono text-primary">{currentPrice} {activeCurrency.symbol}</span>
          </div>
        </div>

        {errorMessage && <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-bold">{errorMessage}</div>}

        <div className="space-y-2.5 pt-1">
          <button type="button" onClick={handleCheckout} disabled={isSubmitting} className="w-full py-3.5 px-6 rounded-xl font-black text-sm bg-primary text-on-primary hover:brightness-110 active:scale-[0.98] transition-all flex items-center justify-center gap-2 shadow-lg disabled:opacity-50 cursor-pointer">
            {isSubmitting ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" />
                <span>جارٍ معالجة الدفع والاشتراك...</span>
              </>
            ) : (
              <>
                <span>تأكيد الدفع والاشتراك ({currentPrice} {activeCurrency.symbol})</span>
                <ChevronLeft className="w-4 h-4" />
              </>
            )}
          </button>
          <div className="flex items-center justify-center gap-1.5 text-[11px] text-on-surface-variant">
            <ShieldCheck className="w-3.5 h-3.5 text-primary" />
            <span>دفع مشفر وآمن 100% متوافق مع معايير PCI-DSS والبنك المركزي</span>
          </div>
        </div>
      </div>
    </div>
  );
}

export default function CheckoutPage() {
  return (
    <div className="min-h-screen flex flex-col bg-surface text-on-surface font-cairo" dir="rtl">
      <header className="h-20 w-full border-b border-outline-variant/15 px-6 lg:px-12 flex items-center justify-between bg-surface-container-lowest/80 backdrop-blur-xl">
        <div className="flex items-center gap-6">
          <BrandLogo href="/" variant="full" size="md" />
          <Link href="/pricing" className="text-xs font-bold text-on-surface-variant hover:text-primary transition-colors flex items-center gap-1">
            <ArrowRight className="w-3.5 h-3.5" />
            <span>العودة لجدول الأسعار</span>
          </Link>
        </div>
        <div className="flex items-center gap-3">
          <ThemeToggle />
          <UserNavDropdown />
        </div>
      </header>
      <main className="flex-1">
        <Suspense fallback={<div className="p-12 text-center text-xs text-on-surface-variant">جارٍ التحميل...</div>}>
          <CheckoutContent />
        </Suspense>
      </main>
    </div>
  );
}
