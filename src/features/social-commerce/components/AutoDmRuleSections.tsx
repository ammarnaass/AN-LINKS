"use client";

import React from "react";
import { Plus, Trash2, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { AutoDmRuleDTO, SocialPlatform } from "../types/social-autodm.types";

interface AutoDmRuleFormProps {
  platform: SocialPlatform;
  triggerKeyword: string;
  customUrl: string;
  replyMessage: string;
  saving: boolean;
  onPlatformChange: (next: SocialPlatform) => void;
  onTriggerKeywordChange: (val: string) => void;
  onCustomUrlChange: (val: string) => void;
  onReplyMessageChange: (val: string) => void;
  onSubmit: (e: React.FormEvent) => void;
}

/** Form for creating an Instagram keyword Auto-DM rule. */
export function AutoDmRuleForm({
  platform,
  triggerKeyword,
  customUrl,
  replyMessage,
  saving,
  onPlatformChange,
  onTriggerKeywordChange,
  onCustomUrlChange,
  onReplyMessageChange,
  onSubmit,
}: AutoDmRuleFormProps) {
  const { t } = useTranslation();

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
      <select
        value={platform}
        onChange={(e) => {
          const next = e.target.value as SocialPlatform;
          onPlatformChange(next === "INSTAGRAM" ? "INSTAGRAM" : "INSTAGRAM");
        }}
        className="sm:col-span-3 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
      >
        <option value="INSTAGRAM">Instagram</option>
        <option value="TIKTOK" disabled>
          TikTok ({t("settings.autoDmComingSoon")})
        </option>
        <option value="X" disabled>
          X / Twitter ({t("settings.autoDmComingSoon")})
        </option>
      </select>
      <input
        type="text"
        required
        value={triggerKeyword}
        onChange={(e) => onTriggerKeywordChange(e.target.value)}
        placeholder={t("settings.autoDmKeywordPlaceholder")}
        className="sm:col-span-4 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
      />
      <input
        type="url"
        value={customUrl}
        onChange={(e) => onCustomUrlChange(e.target.value)}
        placeholder={t("settings.autoDmCustomUrlPlaceholder")}
        dir="ltr"
        className="sm:col-span-5 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
      />
      <input
        type="text"
        required
        value={replyMessage}
        onChange={(e) => onReplyMessageChange(e.target.value)}
        placeholder={t("settings.autoDmReplyPlaceholder")}
        className="sm:col-span-9 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
      />
      <button
        type="submit"
        disabled={saving}
        className="sm:col-span-3 px-4 py-2 rounded-xl bg-primary text-on-primary font-bold flex items-center justify-center gap-1.5 cursor-pointer"
      >
        {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
        <span>{t("settings.autoDmAddRule")}</span>
      </button>
    </form>
  );
}

/** Active Auto-DM rule list with trigger stats and delete button. */
export function AutoDmRulesList({
  rules,
  loading,
  deletingId,
  onRequestDelete,
}: {
  rules: AutoDmRuleDTO[];
  loading: boolean;
  deletingId: string | null;
  onRequestDelete: (id: string) => void;
}) {
  const { t } = useTranslation();

  return (
    <div className="space-y-2">
      {loading ? (
        <div className="py-4 text-center text-xs text-on-surface-variant">{t("settings.autoDmLoading")}</div>
      ) : rules.length === 0 ? (
        <div className="py-4 text-center text-xs text-on-surface-variant">{t("settings.autoDmEmpty")}</div>
      ) : null}
      {rules.map((r) => (
        <div
          key={r.id}
          className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-3 text-xs"
        >
          <div className="space-y-0.5 min-w-0">
            <div className="flex items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-primary/15 text-primary font-mono text-[10px] font-bold">
                {r.platform}
              </span>
              <span className="font-bold text-on-surface">
                {t("settings.autoDmKeywordLabel")} &quot;{r.triggerKeyword}&quot;
              </span>
              <span className="text-[11px] text-on-surface-variant">
                ({t("settings.autoDmRepliesCount", { count: r.triggerCount })})
              </span>
            </div>
            <p className="text-[11px] text-on-surface-variant truncate">{r.replyMessage}</p>
          </div>
          <button
            type="button"
            disabled={deletingId === r.id}
            onClick={() => onRequestDelete(r.id)}
            aria-label={t("common.delete")}
            className="p-1.5 rounded-lg text-on-surface-variant hover:text-error cursor-pointer disabled:opacity-50"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      ))}
    </div>
  );
}
