"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  fetchBuyerLibraryOrders,
  requestBuyerLibraryMagicLink,
} from "../services/orders.client";
import type { BuyerLibraryOrderItem } from "../types/orders.types";

/** Manages buyer library token hydration and magic-link request submission. */
export function useBuyerLibrary() {
  const { t } = useTranslation();
  const [email, setEmail] = useState("");
  const [tokenEmail, setTokenEmail] = useState<string | null>(null);
  const [orders, setOrders] = useState<BuyerLibraryOrderItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const token = new URLSearchParams(window.location.search).get("token")?.trim();
    if (!token) return;

    setLoading(true);
    fetchBuyerLibraryOrders(token)
      .then(({ ok, data: d }) => {
        if (!ok || !d.success) {
          setError(d.error || t("portals.library.expiredToken"));
          return;
        }
        setTokenEmail(d.email || null);
        setOrders(d.orders || []);
      })
      .catch(() => setError(t("portals.library.connectError")))
      .finally(() => setLoading(false));
  }, [t]);

  const handleRequestLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    setStatusMessage(null);
    try {
      const { ok, data: json } = await requestBuyerLibraryMagicLink(email);
      if (!ok || !json.success) {
        setError(json.error || t("portals.library.sendError"));
        return;
      }
      setStatusMessage(json.message || null);
      setEmail("");
    } catch {
      setError(t("portals.library.requestError"));
    } finally {
      setLoading(false);
    }
  };

  return { email, setEmail, tokenEmail, orders, loading, statusMessage, error, handleRequestLink };
}
