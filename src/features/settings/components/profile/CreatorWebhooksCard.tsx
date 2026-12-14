"use client";

import React from "react";
import { Webhook } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { WebhookDeliveryStats } from "../webhooks/WebhookDeliveryStats";
import { CreatorWebhookFormSection } from "./CreatorWebhookFormSection";
import { useCreatorWebhooks } from "../../hooks/useCreatorWebhooks";

export function CreatorWebhooksCard() {
  const { t } = useTranslation();
  const {
    url, setUrl, events, secret, stats, saving, pinging, copied,
    confirmDeleteOpen, setConfirmDeleteOpen, message,
    handleToggleEvent, handleSave, handlePing, handleDelete, copySecret,
  } = useCreatorWebhooks(t);

  const availableEvents = [
    { id: "lead.collected", label: t("settings.webhookEvents.leadCollected") },
    { id: "order.completed", label: t("settings.webhookEvents.orderCompleted") },
    { id: "booking.confirmed", label: t("settings.webhookEvents.bookingConfirmed") },
    { id: "booking.rescheduled", label: t("settings.webhookEvents.bookingRescheduled") },
    { id: "booking.cancelled", label: t("settings.webhookEvents.bookingCancelled") },
    { id: "course.enrolled", label: t("settings.webhookEvents.courseEnrolled") },
    { id: "course.completed", label: t("settings.webhookEvents.courseCompleted") },
  ];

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
