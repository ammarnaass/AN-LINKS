"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { subscribePublicNewsletter } from "../services/landing.client";

/** Manages the public footer newsletter subscription form state and submission. */
export function useLandingNewsletter() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "success" | "error">("idle");
  const [feedback, setFeedback] = useState("");

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email || !email.includes("@")) {
      setStatus("error");
      setFeedback(t("footerNewsletter.invalidEmail"));
      return;
    }

    setStatus("loading");
    setFeedback("");
    try {
      const { ok, data } = await subscribePublicNewsletter(email);

      if (!ok || !data.success) {
        throw new Error(data.error || t("footerNewsletter.subscribeError"));
      }

      setStatus("success");
      setFeedback(data.message || t("footerNewsletter.subscribeSuccess"));
      setEmail("");
    } catch (err) {
      setStatus("error");
      setFeedback(err instanceof Error ? err.message : t("footerNewsletter.genericError"));
    }
  };

  return { email, setEmail, status, feedback, handleSubscribe };
}
