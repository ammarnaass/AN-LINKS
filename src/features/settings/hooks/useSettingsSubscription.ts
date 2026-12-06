"use client";

import { useState, useEffect, useCallback } from "react";
import { useTranslation } from "@/shared/i18n";

export interface PlanDTO {
  id: string;
  slug: string;
  nameAr: string;
  nameEn: string;
  badgeAr?: string | null;
}

export interface QuotasDTO {
  links: { used: number; max: number };
  socials: { used: number; max: number };
  customDomain: boolean;
  advancedThemes: boolean;
  removeBranding: boolean;
  detailedAnalytics: boolean;
}

export interface SubscriptionDTO {
  isSubscribed: boolean;
  plan: PlanDTO;
  status: string;
  billingCycle: string;
  currency: string;
  amountPaid: number;
  currentPeriodEnd: string | null;
  cancelAtPeriodEnd: boolean;
  quotas: QuotasDTO;
}

export interface InvoiceDTO {
  id: string;
  invoiceNumber: string;
  amountTotal: number;
  amountSubtotal: number;
  vatRate?: number;
  taxAmount: number;
  discountAmount: number;
  zatcaQr?: string | null;
  currency: string;
  status: string;
  createdAt: string;
  gatewayCode: string;
}

export function useSettingsSubscription() {
  const { t } = useTranslation();
  const [sub, setSub] = useState<SubscriptionDTO | null>(null);
  const [invoices, setInvoices] = useState<InvoiceDTO[]>([]);
  const [vatNumber, setVatNumber] = useState<string | null>(null);
  const [sellerName, setSellerName] = useState<string | undefined>(undefined);
  const [isLoading, setIsLoading] = useState(true);
  const [statusMessage, setStatusMessage] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);
  const [selectedInvoice, setSelectedInvoice] = useState<InvoiceDTO | null>(null);

  const loadData = useCallback(() => {
    setIsLoading(true);
    fetch("/api/settings/subscription")
      .then(async (r) => {
        const res = await r.json().catch(() => null);
        if (!r.ok || !res?.success || !res?.data) {
          setStatusMessage({ type: "error", text: res?.error || t("settings.subLoadError") });
          return;
        }
        setSub(res.data.subscription);
        setInvoices(res.data.invoices || []);
        setVatNumber(res.data.vatNumber ?? null);
        setSellerName(res.data.sellerName || undefined);
      })
      .catch((err) => setStatusMessage({ type: "error", text: err?.message || t("settings.aiSaveNetworkErr") }))
      .finally(() => setIsLoading(false));
  }, [t]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const cancelSubscription = async () => {
    setStatusMessage(null);
    try {
      const res = await fetch("/api/settings/subscription", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "cancel" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.success) {
        setStatusMessage({ type: "error", text: data.error || t("settings.cancelSubFailed") });
        return;
      }
      setStatusMessage({ type: "success", text: t("settings.cancelSubSuccess") });
      loadData();
    } catch {
      setStatusMessage({ type: "error", text: t("settings.cancelSubNetworkError") });
    }
  };

  return {
    sub,
    invoices,
    vatNumber,
    sellerName,
    isLoading,
    statusMessage,
    cancelSubscription,
    selectedInvoice,
    setSelectedInvoice,
  };
}
