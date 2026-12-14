"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { verifyBioLinkGate } from "../services/bio.client";

/** Handles PIN verification and sensitive-content confirmation before opening gated links. */
export function useBioLinkGate(linkId: string, hasPin: boolean, onClose: () => void) {
  const { t } = useTranslation();
  const [pin, setPin] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isVerifying, setIsVerifying] = useState(false);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!hasPin) {
      window.open(`/go/${linkId}`, "_blank", "noopener,noreferrer");
      onClose();
      return;
    }

    if (!pin.trim()) {
      setError(t("bio.gatePinRequired"));
      return;
    }

    try {
      setIsVerifying(true);
      const { ok, data } = await verifyBioLinkGate(linkId, pin);
      if (!ok || !data.success || !data.redirectUrl) {
        setError(data.error || t("bio.gatePinInvalid"));
        return;
      }
      window.open(data.redirectUrl, "_blank", "noopener,noreferrer");
      setPin("");
      onClose();
    } catch {
      setError(t("bio.gatePinError"));
    } finally {
      setIsVerifying(false);
    }
  };

  return { pin, setPin, error, isVerifying, handleConfirm };
}
