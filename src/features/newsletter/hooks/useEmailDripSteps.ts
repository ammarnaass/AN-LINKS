"use client";

import { useEffect, useState } from "react";
import {
  createNewsletterDripStep,
  deleteNewsletterDripStep,
  fetchNewsletterDripSteps,
} from "../services/newsletter-drip.client";

export interface DripStepItem {
  id: string;
  delayDays: number;
  subject: string;
  body: string;
}

/** Manage loading, creating, and deleting automated drip email steps. */
export function useEmailDripSteps(t: (key: string) => string) {
  const [steps, setSteps] = useState<DripStepItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [delayDays, setDelayDays] = useState("3");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchNewsletterDripSteps()
      .then(({ ok, data }) => {
        if (ok && data.success) {
          setSteps(data.steps || []);
        } else {
          setError(data.error || t("newsletter.dripLoadError"));
        }
      })
      .catch(() => setError(t("newsletter.dripLoadNetError")))
      .finally(() => setLoading(false));
  }, [t]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const { ok, data } = await createNewsletterDripStep({
        delayDays: Number(delayDays),
        subject,
        body,
      });
      if (!ok || !data.success || !data.step) {
        setError(data.error || t("newsletter.dripSaveError"));
        return;
      }
      setSteps((prev) => [...prev, data.step!].sort((a, b) => a.delayDays - b.delayDays));
      setSubject("");
      setBody("");
    } catch {
      setError(t("newsletter.dripSaveNetError"));
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmDelete() {
    if (!deletingId) return;
    setIsDeleting(true);
    setError(null);
    try {
      const { ok, data } = await deleteNewsletterDripStep(deletingId);
      if (!ok) {
        setError(data.error || t("newsletter.dripDeleteError"));
        return;
      }
      setSteps((prev) => prev.filter((s) => s.id !== deletingId));
      setDeletingId(null);
    } catch {
      setError(t("newsletter.dripDeleteNetError"));
    } finally {
      setIsDeleting(false);
    }
  }

  return {
    steps,
    loading,
    saving,
    deletingId,
    setDeletingId,
    isDeleting,
    delayDays,
    setDelayDays,
    subject,
    setSubject,
    body,
    setBody,
    error,
    handleAdd,
    handleConfirmDelete,
  };
}
