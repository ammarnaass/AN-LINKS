"use client";

import { useCallback, useEffect, useState } from "react";
import { fetchCreatorWebhook, postCreatorWebhookAction } from "../services/settings-commerce.client";

/** Manage creator webhook endpoint configuration, delivery stats, ping, and deletion. */
export function useCreatorWebhooks(t: (key: string) => string) {
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>(["lead.collected", "order.completed"]);
  const [secret, setSecret] = useState("");
  const [stats, setStats] = useState({ totalDispatched: 0, deliveredCount: 0, failedCount: 0, successRate: 0 });
  const [saving, setSaving] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchWebhook = useCallback(async () => {
    try {
      const { ok, data: json } = await fetchCreatorWebhook();
      if (!ok) {
        setMessage({ type: "error", text: json.error || t("settings.webhooksLoadErr") });
        return;
      }
      if (json.success && json.data) {
        setUrl(json.data.url || "");
        setEvents(json.data.events || []);
        setSecret(json.data.secretEncrypted || "");
      }
      if (json.success && json.stats) setStats(json.stats);
    } catch {
      setMessage({ type: "error", text: t("settings.webhooksLoadNetErr") });
    }
  }, [t]);

  useEffect(() => {
    void fetchWebhook();
  }, [fetchWebhook]);

  const handleToggleEvent = (eventId: string) => {
    setEvents((prev) => (prev.includes(eventId) ? prev.filter((e) => e !== eventId) : [...prev, eventId]));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const { data: json } = await postCreatorWebhookAction({ url, events });
      if (json.success) {
        setMessage({ type: "success", text: json.message || t("settings.webhooksSaveSuccess") });
        if (json.data?.secretEncrypted && !String(json.data.secretEncrypted).includes("•")) {
          setSecret(json.data.secretEncrypted);
        }
      } else {
        setMessage({ type: "error", text: json.error || t("settings.webhooksSaveFail") });
      }
    } catch {
      setMessage({ type: "error", text: t("settings.aiSaveNetworkErr") });
    } finally {
      setSaving(false);
    }
  };

  const handlePing = async () => {
    setPinging(true);
    setMessage(null);
    try {
      const { data: json } = await postCreatorWebhookAction({ action: "ping" });
      if (json.success) {
        setMessage({ type: "success", text: json.message || "" });
        void fetchWebhook();
      } else {
        setMessage({ type: "error", text: json.error || t("settings.webhooksPingFail") });
      }
    } catch {
      setMessage({ type: "error", text: t("settings.webhooksPingNetErr") });
    } finally {
      setPinging(false);
    }
  };

  const handleDelete = async () => {
    setSaving(true);
    try {
      const { data: json } = await postCreatorWebhookAction({ action: "delete" });
      if (json.success) {
        setUrl("");
        setSecret("");
        setStats({ totalDispatched: 0, deliveredCount: 0, failedCount: 0, successRate: 0 });
        setMessage({ type: "success", text: t("settings.webhooksDeletedMsg") });
        setConfirmDeleteOpen(false);
      }
    } catch {
      setMessage({ type: "error", text: t("settings.webhooksDeleteErr") });
    } finally {
      setSaving(false);
    }
  };

  const copySecret = () => {
    if (!secret) return;
    navigator.clipboard.writeText(secret);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return {
    url, setUrl, events, secret, stats, saving, pinging, copied,
    confirmDeleteOpen, setConfirmDeleteOpen, message,
    handleToggleEvent, handleSave, handlePing, handleDelete, copySecret,
  };
}
