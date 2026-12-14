"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { requestPasswordReset } from "../services/auth-flows.client";

/** Manages password-reset request email state and preview token display. */
export function useForgotPassword() {
  const { t } = useTranslation();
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
      const { ok, data } = await requestPasswordReset(email);

      if (!ok) {
        setErrorMessage(data.error || t("authSecondary.forgotPassword.sendError"));
      } else {
        setSuccessMessage(data.message || null);
        if (data.previewResetToken) {
          setPreviewToken(data.previewResetToken);
        }
      }
    } catch {
      setErrorMessage(t("authSecondary.forgotPassword.networkError"));
    } finally {
      setIsLoading(false);
    }
  };

  return {
    email,
    setEmail,
    isLoading,
    successMessage,
    errorMessage,
    previewToken,
    handleSubmit,
  };
}
