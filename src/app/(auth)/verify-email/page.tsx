"use client";

import React, { useState, useEffect, useRef, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Mail, CheckCircle2, AlertCircle, Loader2, ArrowLeft, MailCheck } from "lucide-react";
import { AppButton, AppInput } from "@/shared/ui";
import { useTranslation, getFontClass } from "@/shared/i18n";
import { buildPreservedAuthHref } from "@/features/auth/utils/auth-ui.utils";

type VerifyStatus = "idle" | "verifying" | "success" | "error";

function VerifyEmailContent() {
  const searchParams = useSearchParams();
  const { t, direction, locale } = useTranslation();
  const fontClass = getFontClass(locale);
  const token = searchParams.get("token")?.trim() || "";
  const loginHref = buildPreservedAuthHref("/login", searchParams);
  const submittedTokenRef = useRef<string | null>(null);

  const [status, setStatus] = useState<VerifyStatus>(token ? "verifying" : "idle");
  const [message, setMessage] = useState<string | null>(null);
  const [resendEmail, setResendEmail] = useState("");
  const [isResending, setIsResending] = useState(false);
  const [resendSuccess, setResendSuccess] = useState<string | null>(null);
  const [resendError, setResendError] = useState<string | null>(null);

  useEffect(() => {
    if (!token || submittedTokenRef.current === token) return;
    submittedTokenRef.current = token;
    setStatus("verifying");
    setMessage(null);

    fetch("/api/auth/verify-email", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          setStatus("error");
          setMessage(data.error || t("authSecondary.verifyEmail.invalidTokenError"));
          return;
        }
        setStatus("success");
        setMessage(data.message || t("authSecondary.verifyEmail.defaultSuccessMessage"));
      })
      .catch(() => {
        setStatus("error");
        setMessage(t("authSecondary.verifyEmail.networkError"));
      });
  }, [token, t]);

  const handleResend = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsResending(true);
    setResendError(null);
    setResendSuccess(null);

    try {
      const res = await fetch("/api/auth/resend-verification", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: resendEmail }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setResendError(data.error || t("authSecondary.verifyEmail.resendError"));
      } else {
        setResendSuccess(data.message);
      }
    } catch {
      setResendError(t("authSecondary.verifyEmail.networkError"));
    } finally {
      setIsResending(false);
    }
  };

  return (
    <div
      dir={direction}
      className={`w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 shadow-2xl space-y-6 text-on-surface ${fontClass}`}
    >
      <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
        <MailCheck className="w-6 h-6" />
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">{t("authSecondary.verifyEmail.title")}</h2>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t("authSecondary.verifyEmail.subtitle")}
        </p>
      </div>

      {status === "verifying" && (
        <div className="bg-surface-container border border-white/10 p-5 rounded-2xl flex items-center gap-3 text-sm">
          <Loader2 className="w-5 h-5 text-primary animate-spin shrink-0" />
          <span>{t("authSecondary.verifyEmail.verifyingNotice")}</span>
        </div>
      )}

      {status === "success" && (
        <div className="space-y-4">
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl flex items-start gap-3 text-xs leading-relaxed">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm mb-1">{t("authSecondary.verifyEmail.successTitle")}</p>
              <p>{message}</p>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            <Link
              href="/dashboard"
              className="w-full py-2.5 px-4 rounded-xl bg-primary text-on-primary text-sm font-bold flex items-center justify-center hover:opacity-90 transition-opacity"
            >
              {t("authSecondary.verifyEmail.goToDashboard")}
            </Link>
            <Link
              href={loginHref}
              className="w-full py-2.5 px-4 rounded-xl border border-outline-variant/40 text-sm font-semibold text-on-surface hover:bg-surface-container flex items-center justify-center gap-2 transition-colors"
            >
              <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
              <span>{t("authSecondary.verifyEmail.loginBtn")}</span>
            </Link>
          </div>
        </div>
      )}

      {status === "error" && message && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-error-container/20 border border-error/30 text-error px-4 py-3 rounded-2xl flex items-center gap-2 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{message}</span>
        </div>
      )}

      {(status === "idle" || status === "error") && (
        <form className="space-y-4" onSubmit={handleResend}>
          {resendError && (
            <div
              role="alert"
              className="bg-error-container/20 border border-error/30 text-error px-4 py-3 rounded-2xl flex items-center gap-2 text-xs"
            >
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{resendError}</span>
            </div>
          )}

          {resendSuccess && (
            <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl flex items-start gap-2.5 text-xs leading-relaxed">
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{resendSuccess}</span>
            </div>
          )}

          <AppInput
            id="verify-resend-email"
            label={t("authSecondary.verifyEmail.resendLabel")}
            type="email"
            required
            autoComplete="email"
            value={resendEmail}
            onChange={(e) => setResendEmail(e.target.value)}
            placeholder="sara@example.com"
            dir="ltr"
            startAdornment={<Mail className="w-4 h-4" />}
          />

          <AppButton type="submit" variant="primary" size="lg" fullWidth isLoading={isResending}>
            {isResending
              ? t("authSecondary.verifyEmail.resending")
              : t("authSecondary.verifyEmail.resendBtn")}
          </AppButton>

          <div className="text-center pt-1">
            <Link
              href={loginHref}
              className="text-xs text-on-surface-variant hover:text-primary transition-colors inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              <span>{t("authSecondary.verifyEmail.backToLogin")}</span>
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

export default function VerifyEmailPage() {
  return (
    <Suspense
      fallback={
        <div className="w-full max-w-md h-64 rounded-3xl bg-surface-container-high/40 animate-pulse" />
      }
    >
      <VerifyEmailContent />
    </Suspense>
  );
}
