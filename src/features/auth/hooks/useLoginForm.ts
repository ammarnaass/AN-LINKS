"use client";

import { useState, useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useTranslation } from "@/shared/i18n";
import { loginWithCredentials } from "../services/auth-credentials.client";
import { cancelOAuth2faSession, verifyOAuth2faSession } from "../services/auth-flows.client";
import { clearAuthCache } from "./useCurrentUser";
import { translateAuthErrorCode } from "../utils/auth-ui.utils";
import { resolveVerifiedPostLoginDestination } from "./auth-post-login.helper";

/** Manages credentials sign-in, step-up TOTP, and pending OAuth 2FA session verification. */
export function useLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { t } = useTranslation();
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
      await cancelOAuth2faSession();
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
        const { ok, status, data } = await verifyOAuth2faSession(totpCode.trim());
        if (!ok || !data.success) {
          if (status === 401) {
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

      const result = await loginWithCredentials(email, password, needsTwoFactor && totpCode.trim() ? totpCode.trim() : undefined, rememberMe);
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

  return {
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
  };
}
