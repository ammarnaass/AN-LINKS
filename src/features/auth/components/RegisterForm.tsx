"use client";

import React from "react";
import Link from "next/link";
import { AlertCircle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { buildPreservedAuthHref, resolvePostAuthDestination } from "../utils/auth-ui.utils";
import { useRegisterForm } from "../hooks/useRegisterForm";
import { GoogleAuthButton, type OAuthStatusItem } from "./GoogleAuthButton";
import { RegisterFormFields } from "./RegisterFormFields";

export function RegisterForm({ initialOAuthStatuses }: { initialOAuthStatuses?: OAuthStatusItem[] } = {}) {
  const { t, direction } = useTranslation();
  const {
    searchParams,
    formData,
    showPassword,
    togglePassword,
    errors,
    isLoading,
    usernameError,
    usernameStatus,
    resolvedUsernameError,
    usernameHelperText,
    handleChange,
    handleSubmit,
  } = useRegisterForm();

  return (
    <div dir={direction} className="w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-outline-variant/25 shadow-2xl space-y-6 text-on-surface">
      <div className="p-1 rounded-2xl bg-surface-container-lowest border border-outline-variant/25 flex items-center gap-1">
        <Link href={buildPreservedAuthHref("/login", searchParams)} className="flex-1 py-2 text-center text-xs font-semibold rounded-xl text-on-surface-variant hover:text-on-surface transition-all">
          {t("auth.login")}
        </Link>
        <Link href={buildPreservedAuthHref("/register", searchParams)} className="flex-1 py-2 text-center text-xs font-bold rounded-xl bg-primary-container text-on-primary-container shadow-md transition-all">
          {t("auth.register")}
        </Link>
      </div>

      <div className="space-y-1">
        <h2 className="text-2xl font-black text-on-surface">{t("auth.registerTitle")}</h2>
        <p className="text-xs text-on-surface-variant">{t("auth.registerSubtitle")}</p>
      </div>

      {errors.length > 0 && (
        <div role="alert" aria-live="assertive" className="bg-error-container/20 border border-error/30 text-error p-3.5 rounded-2xl space-y-1 text-xs">
          {errors.map((err, i) => (
            <div key={i} className="flex items-center gap-1.5">
              <AlertCircle className="w-3.5 h-3.5 shrink-0" />
              <span>{err}</span>
            </div>
          ))}
        </div>
      )}

      <RegisterFormFields
        formData={formData}
        showPassword={showPassword}
        onTogglePassword={togglePassword}
        onChange={handleChange}
        onSubmit={handleSubmit}
        resolvedUsernameError={resolvedUsernameError}
        usernameHelperText={usernameHelperText}
        usernameStatus={usernameStatus}
        isLoading={isLoading}
        hasUsernameFormatError={Boolean(usernameError)}
      />

      <GoogleAuthButton
        mode="register"
        callbackUrl={resolvePostAuthDestination(searchParams, "/dashboard")}
        initialStatuses={initialOAuthStatuses}
      />
    </div>
  );
}
