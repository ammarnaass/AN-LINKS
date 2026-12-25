"use client";

import React, { useId, useState } from "react";
import { AlertCircle } from "lucide-react";
import { useEscapeKey } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import {
  NotificationPayload,
  NotificationType,
  SystemNotificationItem,
  NOTIFICATION_TYPE_MAP,
} from "@/features/notifications";
import { NotificationPreviewCard } from "./NotificationPreviewCard";
import { NotificationFormFields } from "./NotificationFormFields";
import { NotificationFormModalHeader } from "./NotificationFormModalHeader";
import { NotificationFormModalFooter } from "./NotificationFormModalFooter";

interface NotificationFormModalProps {
  initialData?: SystemNotificationItem | null;
  onSave: (payload: NotificationPayload) => Promise<void>;
  onClose: () => void;
}

export function NotificationFormModal({
  initialData,
  onSave,
  onClose,
}: NotificationFormModalProps) {
  const { t, locale, direction } = useTranslation();
  const titleId = useId();
  const [formData, setFormData] = useState<NotificationPayload>({
    title: initialData?.title || "",
    message: initialData?.message || "",
    type: initialData?.type || "ANNOUNCEMENT",
    color: initialData?.color || "#6366f1",
    bgColor: initialData?.bgColor || null,
    icon: initialData?.icon || null,
    position: initialData?.position || "BOTTOM_LEFT",
    target: initialData?.target || "ALL",
    actionLabel: initialData?.actionLabel || "",
    actionUrl: initialData?.actionUrl || "",
    isActive: initialData?.isActive ?? true,
    priority: initialData?.priority ?? 0,
    autoDismissSeconds: initialData?.autoDismissSeconds ?? 10,
  });

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEscapeKey(!isSubmitting, onClose);

  const handleTypeChange = (type: NotificationType) => {
    const meta = NOTIFICATION_TYPE_MAP[type];
    setFormData((prev) => ({ ...prev, type, color: meta.defaultColor }));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      setError(t("admin.notifications.errTitleRequired"));
      return;
    }
    if (!formData.message.trim()) {
      setError(t("admin.notifications.errMessageRequired"));
      return;
    }

    try {
      setIsSubmitting(true);
      setError(null);
      await onSave(formData);
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : t("admin.notifications.errSave"));
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget && !isSubmitting) onClose();
      }}
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200 ${getFontClass(locale)}`}
    >
      <div className="relative w-full max-w-4xl max-h-[90vh] bg-surface-container-lowest rounded-3xl border border-outline-variant/30 shadow-2xl flex flex-col overflow-hidden">
        <NotificationFormModalHeader
          titleId={titleId}
          isEditing={Boolean(initialData)}
          onClose={onClose}
        />

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto p-6 space-y-6">
          {error && (
            <div className="p-3 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <NotificationFormFields formData={formData} onChange={setFormData} onTypeChange={handleTypeChange} />
            </div>

            <div className="lg:col-span-5 p-4 rounded-2xl bg-surface-container-low/50 border border-outline-variant/20 space-y-4 sticky top-0">
              <NotificationPreviewCard payload={formData} />
            </div>
          </div>

          <NotificationFormModalFooter
            isActive={formData.isActive}
            isSubmitting={isSubmitting}
            isEditing={Boolean(initialData)}
            onToggleActive={(checked) => setFormData({ ...formData, isActive: checked })}
            onClose={onClose}
          />
        </form>
      </div>
    </div>
  );
}
