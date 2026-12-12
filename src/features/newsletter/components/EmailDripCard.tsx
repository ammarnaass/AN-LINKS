"use client";

import React, { useEffect, useState } from "react";
import { MailCheck, Plus, Trash2, Loader2, Clock } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import {
  createNewsletterDripStep,
  deleteNewsletterDripStep,
  fetchNewsletterDripSteps,
} from "../services/newsletter-drip.client";

interface DripStepItem {
  id: string;
  delayDays: number;
  subject: string;
  body: string;
}

export function EmailDripCard() {
  const { t, direction } = useTranslation();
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

  return (
    <div className="rounded-3xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5" dir={direction}>
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
          <MailCheck className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-on-surface">{t("newsletter.dripTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("newsletter.dripSubtitle")}</p>
        </div>
      </div>

      <form onSubmit={handleAdd} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="flex items-center gap-2 bg-surface-container-lowest border border-outline-variant/40 rounded-xl px-3 py-2">
            <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>{t("newsletter.dripAfterPrefix")}</span>
            <input
              type="number"
              min={1}
              max={365}
              value={delayDays}
              onChange={(e) => setDelayDays(e.target.value)}
              className="w-12 bg-transparent font-bold text-center focus:outline-none"
            />
            <span>{t("newsletter.dripDaySuffix")}</span>
          </div>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder={t("newsletter.dripSubjectPlaceholder")}
            className="sm:col-span-3 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40"
          />
        </div>
        <textarea
          required
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder={t("newsletter.dripBodyPlaceholder")}
          className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40"
        />
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-primary text-on-primary font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          <span>{t("newsletter.dripAddBtn")}</span>
        </button>
      </form>

      {error && <p className="text-xs text-error font-medium">{error}</p>}

      {loading ? (
        <div className="text-xs text-on-surface-variant flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> {t("common.loading")}
        </div>
      ) : steps.length === 0 ? (
        <p className="text-xs text-on-surface-variant">{t("newsletter.dripEmpty")}</p>
      ) : (
        <div className="space-y-2">
          {steps.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container-lowest/70 border border-outline-variant/20 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary font-bold">
                    {t("newsletter.dripDayBadge", { days: s.delayDays })}
                  </span>
                  <span className="font-bold text-on-surface truncate">{s.subject}</span>
                </div>
                <p className="text-[11px] text-on-surface-variant line-clamp-1">{s.body}</p>
              </div>
              <button
                type="button"
                onClick={() => setDeletingId(s.id)}
                aria-label={t("newsletter.dripDeleteAria")}
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-error cursor-pointer"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      <ConfirmActionModal
        isOpen={Boolean(deletingId)}
        title={t("newsletter.dripDeleteTitle")}
        description={t("newsletter.dripDeleteDesc")}
        confirmLabel={t("common.delete")}
        isLoading={isDeleting}
        onClose={() => setDeletingId(null)}
        onConfirm={handleConfirmDelete}
      />
    </div>
  );
}
