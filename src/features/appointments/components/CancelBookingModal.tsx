"use client";

import React, { useId, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/shared/ui/modal-a11y";

interface CancelBookingModalProps {
  clientName: string;
  onCancel: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

export function CancelBookingModal({
  clientName,
  onCancel,
  onConfirm,
}: CancelBookingModalProps) {
  const { t, direction } = useTranslation();
  const titleId = useId();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEscapeKey(!submitting, onCancel);

  const handleConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await onConfirm(reason);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onCancel();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm"
    >
      <div className="w-full max-w-md bg-surface-container rounded-3xl p-6 border border-outline-variant/30 shadow-2xl space-y-4">
        <div className="flex items-center gap-2.5 text-error">
          <AlertTriangle className="w-5 h-5" />
          <h3 id={titleId} className="text-base font-bold text-on-surface">{t("appointments.cancelModalTitle")}</h3>
        </div>
        <p className="text-xs text-on-surface-variant">
          {t("appointments.cancelModalDescBefore")} <strong>{clientName}</strong> {t("appointments.cancelModalDescAfter")}
        </p>
        <form onSubmit={handleConfirm} className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-on-surface mb-1">{t("appointments.cancelReasonLabel")}</label>
            <textarea
              rows={3}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("appointments.cancelReasonPlaceholder")}
              className="w-full px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onCancel}
              disabled={submitting}
              className="px-4 py-2 rounded-xl font-semibold text-on-surface-variant hover:bg-surface-container-high cursor-pointer"
            >
              {t("appointments.cancelBackBtn")}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-4 py-2 rounded-xl font-bold bg-error text-white hover:bg-error/90 cursor-pointer"
            >
              {submitting ? t("appointments.cancellingBtn") : t("appointments.confirmCancelBtn")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
