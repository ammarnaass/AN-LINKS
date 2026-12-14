"use client";

import React from "react";
import { MessageSquareCode, Info } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { useSocialAutoDm } from "../hooks/useSocialAutoDm";
import { AutoDmRuleForm } from "./AutoDmRuleForm";
import { AutoDmRulesList } from "./AutoDmRulesList";

export function SocialAutoDmCard() {
  const { t, direction } = useTranslation();
  const {
    rules,
    platform,
    setPlatform,
    triggerKeyword,
    setTriggerKeyword,
    replyMessage,
    setReplyMessage,
    customUrl,
    setCustomUrl,
    loading,
    saving,
    deletingId,
    confirmDeleteId,
    setConfirmDeleteId,
    error,
    handleAdd,
    handleDelete,
  } = useSocialAutoDm();

  return (
    <div dir={direction} className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-5 shadow-xl border border-outline-variant/30 text-start">
      <div className="flex items-center gap-3 border-b border-outline-variant/20 pb-4">
        <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400 shrink-0">
          <MessageSquareCode className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-on-surface">{t("settings.autoDmTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.autoDmSubtitle")}</p>
        </div>
      </div>

      <div className="p-3 rounded-xl bg-primary/10 border border-primary/25 text-[11px] text-on-surface flex items-start gap-2">
        <Info className="w-4 h-4 text-primary shrink-0 mt-0.5" />
        <span>{t("settings.autoDmGlobalTokenNotice")}</span>
      </div>

      {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

      <AutoDmRuleForm
        platform={platform}
        triggerKeyword={triggerKeyword}
        customUrl={customUrl}
        replyMessage={replyMessage}
        saving={saving}
        onPlatformChange={setPlatform}
        onTriggerKeywordChange={setTriggerKeyword}
        onCustomUrlChange={setCustomUrl}
        onReplyMessageChange={setReplyMessage}
        onSubmit={handleAdd}
      />

      <AutoDmRulesList rules={rules} loading={loading} deletingId={deletingId} onRequestDelete={setConfirmDeleteId} />

      <ConfirmActionModal
        isOpen={Boolean(confirmDeleteId)}
        title={t("common.delete")}
        description={t("settings.autoDmDeleteConfirm")}
        confirmLabel={t("common.delete")}
        isLoading={Boolean(deletingId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) return handleDelete(confirmDeleteId);
        }}
      />
    </div>
  );
}
