"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { submitSponsorMediaKitInquiry } from "../services/bio-engagement.client";

/** Manages sponsor inquiry form fields and submission for a creator's media kit. */
export function useMediaKitInquiry(username: string) {
  const { t } = useTranslation();
  const [brandName, setBrandName] = useState("");
  const [email, setEmail] = useState("");
  const [budget, setBudget] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setDoneMessage(null);
    try {
      const { ok, data: json } = await submitSponsorMediaKitInquiry(username, {
        brandName,
        email,
        budget,
        message,
      });
      if (!ok || !json.success) {
        setError(json.error || t("portals.mediaKit.submitError"));
        return;
      }
      setDoneMessage(json.message || "");
      setBrandName("");
      setEmail("");
      setBudget("");
      setMessage("");
    } catch {
      setError(t("portals.mediaKit.connectError"));
    } finally {
      setSubmitting(false);
    }
  };

  return {
    brandName,
    setBrandName,
    email,
    setEmail,
    budget,
    setBudget,
    message,
    setMessage,
    submitting,
    doneMessage,
    error,
    handleSubmit,
  };
}
