"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  addAvailabilityException,
  deleteAvailabilityException,
} from "../services/appointments.client";

/** Manages blocked availability exception dates and mutations. */
export function useAvailabilityExceptions(onRefresh: () => Promise<void>) {
  const { t } = useTranslation();
  const [date, setDate] = useState("");
  const [reason, setReason] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!date) return;
    setError(null);
    try {
      setSaving(true);
      const { ok, data } = await addAvailabilityException(date, reason);
      if (ok) {
        setDate("");
        setReason("");
        await onRefresh();
      } else {
        setError(data.error || t("appointments.excAddError"));
      }
    } catch {
      setError(t("appointments.excAddNetError"));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      const { ok, data } = await deleteAvailabilityException(id);
      if (ok) {
        await onRefresh();
      } else {
        setError(data.error || t("appointments.excDelError"));
      }
    } catch {
      setError(t("appointments.excDelNetError"));
    }
  };

  return { date, setDate, reason, setReason, saving, error, handleAdd, handleDelete };
}
