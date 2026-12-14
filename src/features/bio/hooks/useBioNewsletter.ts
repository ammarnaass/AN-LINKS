"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { subscribeBioCreatorNewsletter } from "../services/bio-engagement.client";

/** Manages creator bio newsletter subscription form state and submission. */
export function useBioNewsletter(username: string, isPreview: boolean) {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isSuccess, setIsSuccess] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || isPreview) {
      if (isPreview) setIsSuccess(true);
      return;
    }

    setIsLoading(true);
    setErrorMessage("");

    try {
      const { ok, data } = await subscribeBioCreatorNewsletter(username, email);

      if (ok && data.success) {
        setIsSuccess(true);
        setEmail("");
      } else {
        setErrorMessage(data.error || t("bio.newsletterError"));
      }
    } catch {
      setErrorMessage(t("bio.newsletterNetworkError"));
    } finally {
      setIsLoading(false);
    }
  };

  return { email, setEmail, isLoading, isSuccess, errorMessage, handleSubmit };
}
