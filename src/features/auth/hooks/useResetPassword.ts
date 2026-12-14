"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/shared/i18n";
import { submitPasswordReset } from "../services/auth-flows.client";

/** Handles password reset validation, submission, and timed redirect to login. */
export function useResetPassword(token: string, loginHref: string) {
  const router = useRouter();
  const { t } = useTranslation();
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
      const { ok, data } = await submitPasswordReset(token, password);
      if (!ok) {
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

  return {
    password,
    setPassword,
    confirmPassword,
    setConfirmPassword,
    showPassword,
    setShowPassword,
    isLoading,
    errorMessage,
    isSuccess,
    handleSubmit,
  };
}
