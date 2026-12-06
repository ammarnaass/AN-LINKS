"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Webhook, Send, Key, Copy, Check, Trash2, RefreshCw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { WebhookDeliveryStats } from "../webhooks/WebhookDeliveryStats";

export function CreatorWebhooksCard() {
  const { t } = useTranslation();
  const [url, setUrl] = useState("");
  const [events, setEvents] = useState<string[]>(["lead.collected", "order.completed"]);
  const [secret, setSecret] = useState<string>("");
  const [stats, setStats] = useState({ totalDispatched: 0, deliveredCount: 0, failedCount: 0, successRate: 0 });
  const [saving, setSaving] = useState(false);
  const [pinging, setPinging] = useState(false);
  const [copied, setCopied] = useState(false);
  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const AVAILABLE_EVENTS = [
    { id: "lead.collected", label: t("settings.webhookEvents.leadCollected") },
    { id: "order.completed", label: t("settings.webhookEvents.orderCompleted") },
    { id: "booking.confirmed", label: t("settings.webhookEvents.bookingConfirmed") },
    { id: "booking.rescheduled", label: t("settings.webhookEvents.bookingRescheduled") },
    { id: "booking.cancelled", label: t("settings.webhookEvents.bookingCancelled") },
    { id: "course.enrolled", label: t("settings.webhookEvents.courseEnrolled") },
    { id: "course.completed", label: t("settings.webhookEvents.courseCompleted") },
  ];

  const fetchWebhook = useCallback(async () => {
    try {
      const res = await fetch("/api/settings/webhooks");
      const json = await res.json().catch(() => null);
      if (!res.ok) {
        setMessage({ type: "error", text: json?.error || t("settings.webhooksLoadErr") });
        return;
      }
      if (json?.success && json.data) {
        setUrl(json.data.url || "");
        setEvents(json.data.events || []);
        setSecret(json.data.secretEncrypted || "");
      }
      if (json?.success && json.stats) setStats(json.stats);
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
      const res = await fetch("/api/settings/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url, events }),
      });
      const json = await res.json();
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
      const res = await fetch("/api/settings/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "ping" }),
      });
      const json = await res.json();
      if (json.success) {
        setMessage({ type: "success", text: json.message });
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
      const res = await fetch("/api/settings/webhooks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "delete" }),
      });
      const json = await res.json();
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

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-6 shadow-xl border border-outline-variant/30">
      <div className="flex items-center justify-between border-b border-outline-variant/20 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-xl bg-primary/10 text-primary">
            <Webhook className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-on-surface">{t("settings.webhooksTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("settings.webhooksSubtitle")}</p>
          </div>
        </div>
      </div>

      <WebhookDeliveryStats {...stats} />

      {message && (
        <div className={`p-3 rounded-xl text-xs font-semibold ${message.type === "success" ? "bg-primary/10 text-primary border border-primary/20" : "bg-error/10 text-error border border-error/20"}`}>
          {message.text}
        </div>
      )}

      <form onSubmit={handleSave} className="space-y-4">
        <div className="space-y-1.5">
          <label className="text-xs font-medium text-on-surface-variant">{t("settings.webhooksUrlLabel")}</label>
          <input
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            placeholder="https://hook.eu1.make.com/..."
            className="w-full bg-surface-container px-3.5 py-2.5 rounded-xl border border-outline-variant/30 text-on-surface text-sm font-mono text-start focus:outline-none focus:ring-2 focus:ring-primary/40"
            dir="ltr"
            required
          />
        </div>

        <div className="space-y-2">
          <label className="text-xs font-medium text-on-surface-variant">{t("settings.webhooksEventsLabel")}</label>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
            {AVAILABLE_EVENTS.map((ev) => (
              <label key={ev.id} className="flex items-center gap-2 p-2.5 rounded-xl bg-surface-container border border-outline-variant/20 cursor-pointer hover:bg-surface-container-high transition text-xs">
                <input type="checkbox" checked={events.includes(ev.id)} onChange={() => handleToggleEvent(ev.id)} className="rounded text-primary focus:ring-primary/40" />
                <span className="text-on-surface font-medium">{ev.label}</span>
              </label>
            ))}
          </div>
        </div>

        {secret && (
          <div className="p-3 bg-surface-container rounded-xl border border-outline-variant/30 space-y-1.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-on-surface flex items-center gap-1.5">
                <Key className="w-3.5 h-3.5 text-primary" /> {t("settings.webhooksSecretLabel")}
              </span>
              <button type="button" onClick={copySecret} className="text-primary hover:underline flex items-center gap-1 font-bold">
                {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copied ? t("settings.webhooksCopiedSecret") : t("settings.webhooksCopySecret")}</span>
              </button>
            </div>
            <code className="block text-[11px] font-mono text-on-surface-variant break-all" dir="ltr">{secret}</code>
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/20">
          <div className="flex items-center gap-2">
            <button type="submit" disabled={saving} className="px-5 py-2 rounded-xl bg-primary text-on-primary font-bold text-xs shadow hover:opacity-90 disabled:opacity-50 transition">
              {saving ? t("common.saving") : t("settings.webhooksSaveBtn")}
            </button>
            {url && (
              <button type="button" onClick={handlePing} disabled={pinging || saving} className="px-4 py-2 rounded-xl bg-surface-container-high text-on-surface font-bold text-xs hover:bg-surface-container-highest disabled:opacity-50 transition flex items-center gap-1.5 border border-outline-variant/30">
                {pinging ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5 text-primary" />}
                <span>{t("settings.webhooksPingBtn")}</span>
              </button>
            )}
          </div>
          {secret && (
            <button type="button" onClick={() => setConfirmDeleteOpen(true)} className="px-3 py-2 text-xs font-semibold text-error hover:bg-error/10 rounded-xl transition flex items-center gap-1 cursor-pointer">
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t("common.delete")}</span>
            </button>
          )}
        </div>
      </form>

      <ConfirmActionModal
        isOpen={confirmDeleteOpen}
        title={t("settings.webhooksDeleteConfirmTitle")}
        description={t("settings.webhooksDeleteConfirmDesc")}
        confirmLabel={t("common.delete")}
        isLoading={saving}
        onClose={() => setConfirmDeleteOpen(false)}
        onConfirm={handleDelete}
      />
    </div>
  );
}
