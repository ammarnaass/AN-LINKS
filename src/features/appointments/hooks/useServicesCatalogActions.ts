"use client";

import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { ConsultationServiceItem } from "../types/appointments.types";
import {
  deleteConsultationService,
  toggleConsultationServiceActive,
} from "../services/appointments.client";

/** Manages consultation service activation toggles and deletion confirmation. */
export function useServicesCatalogActions(onRefresh: () => Promise<void>) {
  const { t } = useTranslation();
  const [editingService, setEditingService] = useState<ConsultationServiceItem | null>(null);
  const [isCreating, setIsCreating] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);

  const handleToggleActive = async (service: ConsultationServiceItem) => {
    setActionError(null);
    try {
      const { ok, data } = await toggleConsultationServiceActive(service.id, !service.isActive);
      if (ok) {
        await onRefresh();
      } else {
        setActionError(data.error || t("appointments.toggleServiceError"));
      }
    } catch {
      setActionError(t("appointments.toggleServiceNetError"));
    }
  };

  const handleConfirmDelete = async () => {
    if (!deletingId) return;
    setIsDeleting(true);
    setActionError(null);
    try {
      const { ok, data } = await deleteConsultationService(deletingId);
      if (ok) {
        setDeletingId(null);
        await onRefresh();
      } else {
        setActionError(data.error || t("appointments.deleteServiceError"));
      }
    } catch {
      setActionError(t("appointments.deleteServiceNetError"));
    } finally {
      setIsDeleting(false);
    }
  };

  return {
    editingService,
    setEditingService,
    isCreating,
    setIsCreating,
    deletingId,
    setDeletingId,
    isDeleting,
    actionError,
    handleToggleActive,
    handleConfirmDelete,
  };
}
