"use client";

import React, { useState } from "react";
import { XCircle, Loader2 } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { useEscapeKey } from "@/features/bio/utils/modal-a11y";

interface ClientCancelModalProps {
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}

export function ClientCancelModal({ onClose, onConfirm }: ClientCancelModalProps) {
  const { locale, direction, t } = useTranslation();
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);

  useEscapeKey(true, onClose);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSubmitting(true);
      await onConfirm(reason.trim() || t("portals.bookingPortal.cancelDefaultReason"));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm ${getFontClass(locale)}`}
      dir={direction}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="client-cancel-modal-title"
        onSubmit={handleSubmit}
        className="w-full max-w-md rounded-2xl bg-surface-container border border-outline-variant/40 p-5 space-y-4 shadow-2xl text-start"
      >
        <div className="flex items-center gap-2 text-error">
          <XCircle className="w-5 h-5" />
          <h3 id="client-cancel-modal-title" className="text-sm font-black">
            {t("portals.bookingPortal.cancelModalTitle")}
          </h3>
        </div>
        <p className="text-xs text-on-surface-variant">
          {t("portals.bookingPortal.cancelModalDesc")}
        </p>
        <textarea
          rows={3}
          maxLength={300}
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          placeholder={t("portals.bookingPortal.cancelReasonPlaceholder")}
          className="w-full px-3 py-2 rounded-xl text-xs bg-surface-container-high border border-outline-variant/30 text-on-surface focus:outline-none focus:border-primary resize-none"
        />
        <div className="flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-surface-container-high text-on-surface hover:bg-surface-container cursor-pointer"
          >
            {t("portals.bookingPortal.backBtn")}
          </button>
          <button
            type="submit"
            disabled={submitting}
            className="px-4 py-2 rounded-xl text-xs font-bold bg-error text-white hover:opacity-90 flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
          >
            {submitting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            <span>{t("portals.bookingPortal.confirmCancelBtn")}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
