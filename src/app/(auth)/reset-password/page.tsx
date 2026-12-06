"use client";

import React, { useState, useEffect, Suspense } from "react";
import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { AppButton, AppInput } from "@/shared/ui";
import { useTranslation, getFontClass } from "@/shared/i18n";
import { Lock, CheckCircle2, AlertCircle, ShieldCheck, Eye, EyeOff } from "lucide-react";
import { buildPreservedAuthHref } from "@/features/auth/utils/auth-ui.utils";

function ResetPasswordForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, direction, locale } = useTranslation();
  const fontClass = getFontClass(locale);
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
      setErrorMessage(t("authSecondary.resetPassword.mismatchError"));
      return;
    }

    if (password.length < 8) {
      setErrorMessage(t("authSecondary.resetPassword.minLengthError"));
      return;
    }
    if (password.length > 128) {
      setErrorMessage(t("authSecondary.resetPassword.maxLengthError"));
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
        setErrorMessage(data.error || t("authSecondary.resetPassword.resetFailedError"));
      } else {
        setIsSuccess(true);
      }
    } catch {
      setErrorMessage(t("authSecondary.resetPassword.networkError"));
    } finally {
      setIsLoading(false);
    }
  };

  if (!token) {
    return (
      <div
        dir={direction}
        className={`w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 shadow-2xl space-y-4 text-center ${fontClass}`}
      >
        <AlertCircle className="w-10 h-10 text-error mx-auto" />
        <h2 className="text-xl font-bold">{t("authSecondary.resetPassword.invalidTitle")}</h2>
        <p className="text-xs text-on-surface-variant">
          {t("authSecondary.resetPassword.invalidSubtitle")}
        </p>
        <Link
          href="/forgot-password"
          className="w-full py-2.5 px-4 rounded-xl bg-primary text-on-primary text-sm font-bold flex items-center justify-center hover:opacity-90 transition-opacity"
        >
          {t("authSecondary.resetPassword.requestNewLink")}
        </Link>
      </div>
    );
  }

  return (
    <div
      dir={direction}
      className={`w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 shadow-2xl space-y-6 text-on-surface ${fontClass}`}
    >
      <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
        <ShieldCheck className="w-6 h-6" />
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">{t("authSecondary.resetPassword.title")}</h2>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t("authSecondary.resetPassword.subtitle")}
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
          <h3 className="font-bold text-sm">{t("authSecondary.resetPassword.successTitle")}</h3>
          <p className="text-xs text-on-surface-variant">
            {t("authSecondary.resetPassword.redirectingNotice")}
          </p>
          <Link
            href={loginHref}
            className="inline-flex items-center justify-center gap-1.5 text-xs font-bold text-primary hover:underline pt-1"
          >
            {t("authSecondary.resetPassword.loginNow")}
          </Link>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit}>
          <AppInput
            id="reset-new-password"
            label={t("authSecondary.resetPassword.newPasswordLabel")}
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
                aria-label={
                  showPassword
                    ? t("authSecondary.resetPassword.hidePassword")
                    : t("authSecondary.resetPassword.showPassword")
                }
                className="p-1 text-on-surface-variant hover:text-on-surface transition-colors cursor-pointer"
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            }
          />

          <AppInput
            id="reset-confirm-password"
            label={t("authSecondary.resetPassword.confirmPasswordLabel")}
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
            {isLoading
              ? t("authSecondary.resetPassword.saving")
              : t("authSecondary.resetPassword.submit")}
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
