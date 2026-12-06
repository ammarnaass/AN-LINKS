"use client";

import React, { useState, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AppButton, AppInput } from "@/shared/ui";
import { useTranslation, getFontClass } from "@/shared/i18n";
import { Mail, ArrowLeft, CheckCircle2, AlertCircle, KeyRound } from "lucide-react";
import { buildPreservedAuthHref } from "@/features/auth/utils/auth-ui.utils";

function ForgotPasswordForm() {
  const searchParams = useSearchParams();
  const { t, direction, locale } = useTranslation();
  const fontClass = getFontClass(locale);
  const loginHref = buildPreservedAuthHref("/login", searchParams);
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [previewToken, setPreviewToken] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);
    setErrorMessage(null);
    setSuccessMessage(null);
    setPreviewToken(null);

    try {
      const res = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();

      if (!res.ok) {
        setErrorMessage(data.error || t("authSecondary.forgotPassword.sendError"));
      } else {
        setSuccessMessage(data.message);
        if (data.resetToken) {
          setPreviewToken(data.resetToken);
        }
      }
    } catch {
      setErrorMessage(t("authSecondary.forgotPassword.networkError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      dir={direction}
      className={`w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-white/5 shadow-2xl space-y-6 text-on-surface ${fontClass}`}
    >
      <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
        <KeyRound className="w-6 h-6" />
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">{t("authSecondary.forgotPassword.title")}</h2>
        <p className="text-xs text-on-surface-variant leading-relaxed">
          {t("authSecondary.forgotPassword.subtitle")}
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

      {successMessage ? (
        <div className="space-y-4">
          <div className="bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 p-4 rounded-2xl flex items-start gap-3 text-xs leading-relaxed">
            <CheckCircle2 className="w-5 h-5 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-sm mb-1">{t("authSecondary.forgotPassword.successTitle")}</p>
              <p>{successMessage}</p>
            </div>
          </div>

          {previewToken && (
            <div className="p-3 bg-surface-container rounded-xl border border-outline-variant/30 text-xs space-y-2">
              <span className="text-[11px] text-primary font-bold">
                {t("authSecondary.forgotPassword.previewLinkLabel")}
              </span>
              <Link
                href={`/reset-password?token=${encodeURIComponent(previewToken)}`}
                className="block text-primary underline truncate font-mono text-[11px]"
                dir="ltr"
              >
                /reset-password?token={previewToken.slice(0, 16)}...
              </Link>
            </div>
          )}

          <Link
            href={loginHref}
            className="w-full py-2.5 px-4 rounded-xl border border-outline-variant/40 text-sm font-semibold text-on-surface hover:bg-surface-container flex items-center justify-center gap-2 transition-colors mt-2"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180" />
            <span>{t("authSecondary.forgotPassword.backToLogin")}</span>
          </Link>
        </div>
      ) : (
        <form className="space-y-4" onSubmit={handleSubmit}>
          <AppInput
            id="forgot-email"
            label={t("authSecondary.forgotPassword.emailLabel")}
            type="email"
            required
            autoComplete="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="sara@example.com"
            dir="ltr"
            startAdornment={<Mail className="w-4 h-4" />}
          />

          <AppButton
            type="submit"
            variant="primary"
            size="lg"
            fullWidth
            isLoading={isLoading}
          >
            {isLoading
              ? t("authSecondary.forgotPassword.submitting")
              : t("authSecondary.forgotPassword.submit")}
          </AppButton>

          <div className="text-center pt-2">
            <Link
              href={loginHref}
              className="text-xs text-on-surface-variant hover:text-primary transition-colors inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-3.5 h-3.5 rtl:rotate-180" />
              <span>{t("authSecondary.forgotPassword.rememberedLogin")}</span>
            </Link>
          </div>
        </form>
      )}
    </div>
  );
}

export default function ForgotPasswordPage() {
  return (
    <Suspense fallback={<div className="w-full max-w-md h-64 rounded-3xl bg-surface-container-high/40 animate-pulse" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
