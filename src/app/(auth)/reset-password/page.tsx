"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { AppButton, AppInput } from "@/shared/ui";
import { Lock, CheckCircle2, AlertCircle, ShieldCheck, Eye, EyeOff } from "lucide-react";

import { buildPreservedAuthHref } from "@/features/auth/utils/auth-ui.utils";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";
  const loginHref = buildPreservedAuthHref("/login", searchParams);

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSuccess, setIsSuccess] = useState(false);

  useEffect(() => {
    if (!isSuccess) return;
    const timer = setTimeout(() => {
      router.push(loginHref);
    }, 2500);
    return () => clearTimeout(timer);
  }, [isSuccess, router, loginHref]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage(null);

    if (password !== confirmPassword) {
      setErrorMessage("كلمتا المرور غير متطابقتين");
      return;
    }

    if (password.length < 8) {
      setErrorMessage("يجب ألا تقل كلمة المرور عن 8 أحرف");
      return;
    }
    if (password.length > 128) {
      setErrorMessage("كلمة المرور يجب ألا تتجاوز 128 حرفاً");
      return;
    }

    setIsLoading(true);
    try {
      const res = await fetch("/api/auth/reset-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token, newPassword: password }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || "فشل تعيين كلمة المرور");
      } else {
        setIsSuccess(true);
      }
    } catch {
      setErrorMessage("فشل الاتصال بالخادم. يرجى إعادة المحاولة.");
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <div className="w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 shadow-2xl space-y-4 text-center">
        <AlertCircle className="w-10 h-10 text-error mx-auto" />
        <h2 className="text-xl font-bold">الرابط غير صالح</h2>
        <p className="text-xs text-on-surface-variant">
          رمز الاستعادة غير موجود في الرابط. يرجى طلب رابط جديد.
        </p>
        <Link
          href="/forgot-password"
          className="w-full py-2.5 px-4 rounded-xl bg-primary text-on-primary text-sm font-bold flex items-center justify-center hover:opacity-90 transition-opacity"
        >
          طلب رابط استعادة جديد
        </Link>
      </div>
    );
  }

  return (
    <div className="w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 shadow-2xl space-y-6 text-on-surface">
      <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
        <ShieldCheck className="w-6 h-6" />
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">تعيين كلمة مرور جديدة</h2>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          أدخل كلمة المرور الجديدة وتأكيدها لتأمين حسابك والتمكن من الدخول مجدداً.
        </p>
      </div>

      {errorMessage && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-error-container/20 border border-error/30 text-error px-4 py-3 rounded-2xl flex items-center gap-2 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMessage}</span>
        </div>
      )}

      {isSuccess ? (
        <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl text-center space-y-3">
          <CheckCircle2 className="w-8 h-8 mx-auto" />
          <h3 className="font-bold text-sm">تم تغيير كلمة المرور بنجاح!</h3>
          <p className="text-xs text-on-surface-variant">جاري توجيهك إلى صفحة تسجيل الدخول تلقائياً...</p>
          <Link
            href={loginHref}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-primary hover:underline pt-1"
          >
            تسجيل الدخول الآن
          </Link>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit}>
          <AppInput
            id="reset-new-password"
            label="كلمة المرور الجديدة"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="new-password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            dir="ltr"
            startAdornment={<Lock className="w-4 h-4" />}
            endAdornment={
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "إخفاء كلمة المرور" : "إظهار كلمة المرور"}
                className="p-1 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <AppInput
            id="reset-confirm-password"
            label="تأكيد كلمة المرور"
            type={showPassword ? "text" : "password"}
            required
            autoComplete="new-password"
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            placeholder="••••••••"
            dir="ltr"
            startAdornment={<Lock className="w-4 h-4" />}
          />

          <AppButton
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
          >
            {isLoading ? "جاري الحفظ..." : "حفظ كلمة المرور الجديدة"}
          </AppButton>
        </form>
      )}
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md h-[420px] p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 animate-pulse" />
      }
    >
      <ResetPasswordForm />
    </Suspense>
  );
}
