"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { AutoDmRuleDTO } from "../types/social-autodm.types";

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
