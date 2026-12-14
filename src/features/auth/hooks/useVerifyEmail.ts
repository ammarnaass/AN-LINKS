"use client";

import type React from "react";
import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { resendVerificationEmailRequest, verifyEmailTokenRequest } from "../services/auth-flows.client";

export type VerifyStatus = "idle" | "verifying" | "success" | "error";

/** Automatically verifies email confirmation tokens and handles verification email resends. */
export function useVerifyEmail(token: string) {
  const { t } = useTranslation();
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

    verifyEmailTokenRequest(token)
      .then(({ ok, data }) => {
        if (!ok) {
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
      const { ok, data } = await resendVerificationEmailRequest(resendEmail);
      if (!ok) setResendError(data.error || t("authSecondary.verifyEmail.resendError"));
      else setResendSuccess(data.message || null);
    } catch {
      setResendError(t("authSecondary.verifyEmail.networkError"));
    } finally {
      setIsResending(false);
    }
  };

  return {
    status,
    message,
    resendEmail,
    setResendEmail,
    isResending,
    resendSuccess,
    resendError,
    handleResend,
  };
}
