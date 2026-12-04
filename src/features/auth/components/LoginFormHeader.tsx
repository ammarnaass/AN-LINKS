"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle, KeyRound } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface LoginFormHeaderProps {
  oauth2faMode: boolean;
  loginHref: string;
  registerHref: string;
  twoFactorNotice: string | null;
  error: string | null;
}

export function LoginFormHeader({
  oauth2faMode,
  loginHref,
  registerHref,
  twoFactorNotice,
  error,
}: LoginFormHeaderProps) {
  const { t } = useTranslation();

  return (
    <>
      {!oauth2faMode && (
        <div className="p-1 rounded-2xl bg-surface-container-lowest border border-white/5 flex items-center gap-1">
          <Link
            href={loginHref}
            className="flex-1 py-2 text-center text-xs font-bold rounded-xl bg-primary-container text-on-primary-container shadow-md transition-all"
          >
            {t("auth.login")}
          </Link>
          <Link
            href={registerHref}
            className="flex-1 py-2 text-center text-xs font-semibold rounded-xl text-on-surface-variant hover:text-on-surface transition-all"
          >
            {t("auth.register")}
          </Link>
        </div>
      )}

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">
          {oauth2faMode ? t("auth.twoFactorTitle") : t("auth.welcomeBack")}
        </h2>
        <p className="text-xs text-on-surface-variant">
          {oauth2faMode ? t("auth.twoFactorSubtitle") : t("auth.loginSubtitle")}
        </p>
      </div>

      {twoFactorNotice && !error && (
        <div
          role="status"
          aria-live="polite"
          className="bg-primary-container/20 border border-primary/30 text-primary px-4 py-3 rounded-2xl flex items-center gap-2 text-xs"
        >
          <KeyRound className="w-4 h-4 shrink-0" />
          <span>{twoFactorNotice}</span>
        </div>
      )}

      {error && (
        <div
          role="alert"
          aria-live="assertive"
          className="bg-error-container/20 border border-error/30 text-error px-4 py-3 rounded-2xl flex items-center gap-2 text-xs"
        >
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}
    </>
  );
}
