"use client";

import React, { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { LogIn, KeyRound, LogOut } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { loginWithCredentials } from "../services/auth.service";
import { clearAuthCache } from "../hooks/useCurrentUser";
import {
  buildPreservedAuthHref,
  resolvePostAuthDestination,
  resolveVerifiedPostLoginDestination,
  translateAuthErrorCode,
} from "../utils/auth-ui.utils";
import { AppButton, AppInput } from "@/shared/ui";
import { GoogleAuthButton, type OAuthStatusItem } from "./GoogleAuthButton";
import { LoginCredentialsFields } from "./LoginCredentialsFields";
import { LoginFormHeader } from "./LoginFormHeader";

export function LoginForm({
  initialOAuthStatuses,
}: {
  initialOAuthStatuses?: OAuthStatusItem[];
} = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t, direction } = useTranslation();
  const { update: updateSession, status: sessionStatus } = useSession();
  const isVerify2faQuery = searchParams?.get("verify2fa") === "1";
  const queryErrorCode = searchParams?.get("error");
  const isOAuth2faReady = isVerify2faQuery && sessionStatus === "authenticated";

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [totpCode, setTotpCode] = useState("");
  const [needsTwoFactor, setNeedsTwoFactor] = useState(isOAuth2faReady);
  const [oauth2faMode, setOauth2faMode] = useState(isOAuth2faReady);
  const [rememberMe, setRememberMe] = useState(true);
  const [error, setError] = useState<string | null>(() => translateAuthErrorCode(queryErrorCode, t));
  const [twoFactorNotice, setTwoFactorNotice] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isVerify2faQuery && sessionStatus === "authenticated") {
      setOauth2faMode(true);
      setNeedsTwoFactor(true);
    } else if ((!isVerify2faQuery || sessionStatus === "unauthenticated") && oauth2faMode) {
      setOauth2faMode(false);
      setNeedsTwoFactor(false);
    }
  }, [isVerify2faQuery, sessionStatus, oauth2faMode]);

  useEffect(() => {
    setError(translateAuthErrorCode(queryErrorCode, t));
  }, [queryErrorCode, t]);

  const handleCancelOAuth2fa = async () => {
    setIsLoading(true);
    try {
      await fetch("/api/auth/verify-oauth-2fa", { method: "DELETE" }).catch(() => {});
      clearAuthCache();
      await signOut({ callbackUrl: "/login" });
    } catch {
      router.push("/login");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setTwoFactorNotice(null);
    setIsLoading(true);

    try {
      if (oauth2faMode) {
        const res = await fetch("/api/auth/verify-oauth-2fa", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ totpCode: totpCode.trim() }),
        });
        const data = await res.json();
        if (!res.ok || !data.success) {
          if (res.status === 401) {
            setOauth2faMode(false);
            setNeedsTwoFactor(false);
          }
          setError(data.error || t("auth.invalid2faCode"));
          return;
        }
        await updateSession?.().catch(() => {});
        const destination = await resolveVerifiedPostLoginDestination(searchParams);
        router.push(destination);
        router.refresh();
        return;
      }

      const result = await loginWithCredentials(
        email,
        password,
        needsTwoFactor && totpCode.trim() ? totpCode.trim() : undefined,
        rememberMe
      );

      if (result?.error) {
        if (result.error === "2FA_REQUIRED" || result.error.includes("2FA")) {
          setNeedsTwoFactor(true);
          setTwoFactorNotice(t("auth.twoFactorRequiredNotice"));
        } else {
          setError(result.error);
        }
      } else {
        await updateSession?.().catch(() => {});
        const destination = await resolveVerifiedPostLoginDestination(searchParams);
        router.push(destination);
        router.refresh();
      }
    } catch {
      setError(t("auth.unexpectedError"));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div
      dir={direction}
      className="w-full max-w-md p-8 rounded-3xl bg-surface-container-high/60 border border-outline-variant/25 shadow-2xl space-y-6 text-on-surface"
    >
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
          {isLoading
            ? t("auth.verifying")
            : oauth2faMode
              ? t("auth.confirmCodeAndContinue")
              : t("auth.login")}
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
