"use client";

import React from "react";
import { Plus, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { SocialPlatform } from "../types/social-autodm.types";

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
