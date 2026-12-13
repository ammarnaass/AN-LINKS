"use client";

import { useEffect, useState } from "react";
import {
  fetchDeletionRequestStatus,
  submitAccountDeletionRequest,
} from "../services/settings-account.client";

/** Manage account data exports and deletion request submission/state for DangerZoneTab. */
export function useDangerZoneAccount(t: (key: string) => string) {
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
    fetchDeletionRequestStatus()
      .then(({ ok, data }) => {
        if (active && ok && data.success && data.pending) {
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
      const { ok, data } = await submitAccountDeletionRequest(currentPassword);
      if (ok && data.success) {
        setDeletionPending(true);
        setDeleteFeedback({ type: "success", text: data.message || "" });
        setCurrentPassword("");
      } else {
        setDeleteFeedback({
          type: "error",
          text: data.error || t("settings.deleteRequestError"),
        });
      }
    } catch {
      setDeleteFeedback({
        type: "error",
        text: t("settings.deleteRequestNetworkError"),
      });
    } finally {
      setIsConfirmOpen(false);
      setIsSubmitting(false);
    }
  };

  return {
    isExporting,
    currentPassword,
    setCurrentPassword,
    isSubmitting,
    isConfirmOpen,
    setIsConfirmOpen,
    deletionPending,
    deleteFeedback,
    handleExport,
    handleRequestDeletion,
  };
}
