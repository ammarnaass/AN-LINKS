"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  fetchCustomDomainData,
  removeCustomDomain,
  saveCustomDomain,
  verifyCustomDomainDns,
} from "../services/settings-account.client";

export interface DomainData {
  customDomain: string | null;
  domainVerified: boolean;
  verificationToken: string | null;
  domainVerifiedAt: string | null;
  instructions?: {
    cname: { type: string; name: string; target: string };
    txt: { type: string; name: string; value: string };
  };
}

/** Manages custom domain DNS verification, persistence, and removal state. */
export function useCustomDomainState() {
  const { t } = useTranslation();
  const [domainData, setDomainData] = useState<DomainData | null>(null);
  const [domainInput, setDomainInput] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [confirmRemoveOpen, setConfirmRemoveOpen] = useState(false);
  const [hostingSyncWarning, setHostingSyncWarning] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ text: string; isError: boolean } | null>(null);

  const fetchDomainData = useCallback(async () => {
    try {
      setIsLoading(true);
      const { ok, data: json } = await fetchCustomDomainData();
      if (ok && json.success && json.data) {
        setDomainData(json.data);
        if (json.data.customDomain) setDomainInput(json.data.customDomain);
        setStatusMessage(null);
      } else {
        setStatusMessage({ text: json.error || t("settings.domainLoadErr"), isError: true });
      }
    } catch {
      setStatusMessage({ text: t("settings.domainLoadNetErr"), isError: true });
    } finally {
      setIsLoading(false);
    }
  }, [t]);

  useEffect(() => { void fetchDomainData(); }, [fetchDomainData]);

  const handleSaveDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!domainInput.trim()) return;
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const { data: json } = await saveCustomDomain(domainInput);
      if (json.success) {
        setStatusMessage({ text: json.message || "", isError: false });
        await fetchDomainData();
      } else {
        setStatusMessage({ text: json.error || t("settings.domainSaveFailed"), isError: true });
      }
    } catch {
      setStatusMessage({ text: t("settings.aiSaveNetworkErr"), isError: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleVerify = async () => {
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const { data: json } = await verifyCustomDomainDns();
      if (json.success && json.verified) {
        setHostingSyncWarning(json.data?.hostingSynced === false);
        setStatusMessage({ text: json.message || "", isError: false });
        await fetchDomainData();
      } else {
        setStatusMessage({ text: json.error || t("settings.domainDnsIncomplete"), isError: true });
      }
    } catch {
      setStatusMessage({ text: t("settings.domainDnsErr"), isError: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRemove = async () => {
    setIsSubmitting(true);
    setStatusMessage(null);
    try {
      const { data: json } = await removeCustomDomain();
      if (json.success) {
        setDomainInput("");
        setStatusMessage({ text: t("settings.domainRemovedSuccess"), isError: false });
        setConfirmRemoveOpen(false);
        await fetchDomainData();
      } else {
        setStatusMessage({ text: json.error || t("settings.domainRemoveFailed"), isError: true });
      }
    } catch {
      setStatusMessage({ text: t("settings.aiSaveNetworkErr"), isError: true });
    } finally {
      setIsSubmitting(false);
    }
  };

  return {
    domainData, domainInput, setDomainInput, isLoading, isSubmitting,
    confirmRemoveOpen, setConfirmRemoveOpen, hostingSyncWarning, statusMessage,
    handleSaveDomain, handleVerify, handleRemove,
  };
}
