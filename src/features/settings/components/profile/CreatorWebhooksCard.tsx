"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Webhook } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { WebhookDeliveryStats } from "../webhooks/WebhookDeliveryStats";
import { fetchCreatorWebhook, postCreatorWebhookAction } from "../../services/settings-commerce.client";
import { CreatorWebhookFormSection } from "./CreatorWebhookFormSection";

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

  const availableEvents = [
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

      <CreatorWebhookFormSection
        url={url}
        events={events}
        secret={secret}
        availableEvents={availableEvents}
        saving={saving}
        pinging={pinging}
        copied={copied}
        onUrlChange={setUrl}
        onToggleEvent={handleToggleEvent}
        onCopySecret={copySecret}
        onSave={handleSave}
        onPing={handlePing}
        onOpenDeleteConfirm={() => setConfirmDeleteOpen(true)}
      />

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
