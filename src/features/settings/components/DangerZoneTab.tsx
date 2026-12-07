"use client";

import React, { useEffect, useState } from "react";
import { AlertTriangle, Clock, FileSpreadsheet, FileJson } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";

export function DangerZoneTab() {
  const { t, direction } = useTranslation();
  const [isExporting, setIsExporting] = useState<string | null>(null);
  const [currentPassword, setCurrentPassword] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [deletionPending, setDeletionPending] = useState(false);
  const [deleteFeedback, setDeleteFeedback] = useState<{
    type: "success" | "error";
    text: string;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/settings/delete-request")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (active && d?.success && d.pending) {
          setDeletionPending(true);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const handleExport = (format: "json" | "csv") => {
    setIsExporting(format);
    window.location.href = `/api/settings/export?format=${format}`;
    setTimeout(() => setIsExporting(null), 2000);
  };

  const handleRequestDeletion = async () => {
    setIsSubmitting(true);
    setDeleteFeedback(null);
    try {
      const res = await fetch("/api/settings/delete-request", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ currentPassword }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setDeletionPending(true);
        setDeleteFeedback({ type: "success", text: data.message });
        setCurrentPassword("");
        setIsConfirmOpen(false);
      } else {
        setDeleteFeedback({
          type: "error",
          text: data?.error || t("settings.deleteRequestError"),
        });
        setIsConfirmOpen(false);
      }
    } catch {
      setDeleteFeedback({
        type: "error",
        text: t("settings.deleteRequestNetworkError"),
      });
      setIsConfirmOpen(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <section
      dir={direction}
      className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-6 shadow-xl border border-error/30 text-start"
    >
      <div className="flex items-center gap-3 text-error pb-3 border-b border-error/20">
        <AlertTriangle className="w-6 h-6 shrink-0" />
        <div>
          <h3 className="font-bold text-base">{t("settings.dangerZoneTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.dangerZoneSubtitle")}</p>
        </div>
      </div>

      <div className="space-y-4">
        <div className="p-4 rounded-xl bg-surface-container border border-outline-variant/20 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h4 className="font-bold text-sm text-on-surface">
              {t("settings.dataPortabilityTitle")}
            </h4>
            <p className="text-xs text-on-surface-variant mt-1">
              {t("settings.dataPortabilityDesc")}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => handleExport("json")}
              disabled={isExporting !== null}
              className="px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-semibold transition flex items-center gap-2 border border-outline-variant/30"
              title={t("settings.exportJsonTitle")}
            >
              <FileJson className="w-4 h-4 text-primary" />
              <span>{isExporting === "json" ? t("settings.exportPreparing") : "JSON"}</span>
            </button>
            <button
              type="button"
              onClick={() => handleExport("csv")}
              disabled={isExporting !== null}
              className="px-3.5 py-2 rounded-xl bg-surface-container-high hover:bg-surface-bright text-on-surface text-xs font-semibold transition flex items-center gap-2 border border-outline-variant/30"
              title={t("settings.exportCsvTitle")}
            >
              <FileSpreadsheet className="w-4 h-4 text-emerald-700 dark:text-emerald-400" />
              <span>
                {isExporting === "csv" ? t("settings.exportPreparing") : "CSV (Excel)"}
              </span>
            </button>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-error-container/10 border border-error/30 space-y-3">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <h4 className="font-bold text-sm text-error">{t("settings.deleteRequestTitle")}</h4>
              <p className="text-xs text-on-surface-variant">{t("settings.deleteRequestDesc")}</p>
              {!deletionPending && (
                <input
                  type="password"
                  aria-label={t("settings.deleteRequestPasswordPlaceholder")}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder={t("settings.deleteRequestPasswordPlaceholder")}
                  className="mt-2 w-full sm:w-80 px-3 py-1.5 rounded-xl bg-surface-container border border-error/30 text-xs text-on-surface"
                />
              )}
            </div>
            <button
              type="button"
              disabled={isSubmitting || deletionPending}
              onClick={() => setIsConfirmOpen(true)}
              className="px-4 py-2 rounded-xl bg-error hover:bg-red-700 disabled:opacity-50 text-white text-xs font-bold transition self-start sm:self-auto cursor-pointer shrink-0 inline-flex items-center gap-1.5"
            >
              {deletionPending && <Clock className="w-3.5 h-3.5" />}
              <span>
                {deletionPending
                  ? t("settings.deleteRequestPending")
                  : isSubmitting
                    ? t("settings.deleteRequestSubmitting")
                    : t("settings.deleteRequestSubmit")}
              </span>
            </button>
          </div>

          {deletionPending && !deleteFeedback && (
            <div className="p-3 rounded-xl text-xs font-semibold bg-amber-500/10 text-amber-800 dark:text-amber-300 border border-amber-500/30">
              {t("settings.deleteRequestPendingHint")}
            </div>
          )}

          {deleteFeedback && (
            <div
              className={`p-3 rounded-xl text-xs font-bold ${
                deleteFeedback.type === "success"
                  ? "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-500/30"
                  : "bg-error/10 text-error border border-error/30"
              }`}
            >
              {deleteFeedback.text}
            </div>
          )}
        </div>
      </div>

      <ConfirmActionModal
        isOpen={isConfirmOpen}
        title={t("settings.deleteRequestConfirmTitle")}
        description={t("settings.deleteRequestConfirm")}
        confirmLabel={t("settings.deleteRequestSubmit")}
        isLoading={isSubmitting}
        onClose={() => setIsConfirmOpen(false)}
        onConfirm={handleRequestDeletion}
      />
    </section>
  );
}
