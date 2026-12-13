"use client";

import React from "react";
import { LogIn, KeyRound, LogOut } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { buildPreservedAuthHref, resolvePostAuthDestination } from "../utils/auth-ui.utils";
import { useLoginFormState } from "../hooks/useLoginForm";
import { AppButton, AppInput } from "@/shared/ui";
import { GoogleAuthButton, type OAuthStatusItem } from "./GoogleAuthButton";
import { LoginCredentialsFields } from "./LoginCredentialsFields";
import { LoginFormHeader } from "./LoginFormHeader";

export function LoginForm({ initialOAuthStatuses }: { initialOAuthStatuses?: OAuthStatusItem[] } = {}) {
  const { t, direction } = useTranslation();
  const {
    searchParams,
    email,
    setEmail,
    password,
    setPassword,
    showPassword,
    setShowPassword,
    totpCode,
    setTotpCode,
    needsTwoFactor,
    setNeedsTwoFactor,
    oauth2faMode,
    rememberMe,
    setRememberMe,
    error,
    twoFactorNotice,
    setTwoFactorNotice,
    isLoading,
    handleCancelOAuth2fa,
    handleSubmit,
  } = useLoginFormState();

  return (
    <div dir={direction} className="w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-outline-variant/25 shadow-2xl space-y-6 text-on-surface">
      <LoginFormHeader
        oauth2faMode={oauth2faMode}
        loginHref={buildPreservedAuthHref("/login", searchParams)}
        registerHref={buildPreservedAuthHref("/register", searchParams)}
        twoFactorNotice={twoFactorNotice}
        error={error}
      />

      <form className="space-y-4" onSubmit={handleSubmit}>
        {!oauth2faMode && (
          <LoginCredentialsFields
            email={email}
            onEmailChange={(value) => {
              setEmail(value);
              if (needsTwoFactor && !oauth2faMode) {
                setNeedsTwoFactor(false);
                setTotpCode("");
                setTwoFactorNotice(null);
              }
            }}
            password={password}
            onPasswordChange={setPassword}
            showPassword={showPassword}
            onToggleShowPassword={() => setShowPassword((prev) => !prev)}
            rememberMe={rememberMe}
            onRememberMeChange={setRememberMe}
            forgotPasswordHref={buildPreservedAuthHref("/forgot-password", searchParams)}
          />
        )}

        {needsTwoFactor && (
          <AppInput
            id="login-totp"
            label={t("auth.twoFactorCodeLabel")}
            type="text"
            required
            value={totpCode}
            onChange={(e) => setTotpCode(e.target.value)}
            placeholder={t("auth.twoFactorCodePlaceholder")}
            dir="ltr"
            autoComplete="one-time-code"
            startAdornment={<KeyRound className="w-4 h-4" />}
          />
        )}

        <AppButton
          type="submit"
          variant="primary"
          size="lg"
          fullWidth
          isLoading={isLoading}
          rightIcon={<LogIn className="w-4 h-4 rtl:rotate-180" />}
        >
          {isLoading ? t("auth.verifying") : oauth2faMode ? t("auth.confirmCodeAndContinue") : t("auth.login")}
        </AppButton>

        {oauth2faMode && (
          <AppButton
            type="button"
            variant="ghost"
            size="md"
            fullWidth
            disabled={isLoading}
            onClick={handleCancelOAuth2fa}
            rightIcon={<LogOut className="w-4 h-4 rtl:rotate-180" />}
          >
            {t("auth.cancelAndLogout")}
          </AppButton>
        )}
      </form>

      {!oauth2faMode && (
        <GoogleAuthButton
          label={t("auth.orQuickContinueWith")}
          mode="login"
          callbackUrl={resolvePostAuthDestination(searchParams, "/dashboard")}
          initialStatuses={initialOAuthStatuses}
        />
      )}
    </div>
  );
}
