"use client";

import React from "react";
import { MailCheck, Plus, Loader2, Clock } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { useEmailDripSteps } from "../hooks/useEmailDripSteps";
import { DripStepRow } from "./DripStepRow";

export function EmailDripCard() {
  const { t, direction } = useTranslation();
  const {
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
  } = useEmailDripSteps(t);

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
            <DripStepRow key={s.id} step={s} onRequestDelete={setDeletingId} t={t} />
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
