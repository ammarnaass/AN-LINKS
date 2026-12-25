"use client";

import React from "react";
import { Copy, Check, Save } from "lucide-react";
import { AppButton } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import type { AdminOAuthProviderDTO, OAuthProviderKey } from "../../types/oauth.types";

interface OAuthProviderCardFooterProps {
  item: AdminOAuthProviderDTO;
  isEnabled: boolean;
  isReadyToPublish: boolean;
  onSave: (provider: OAuthProviderKey, overrideEnabled?: boolean) => void;
  onCopyCallback: (provider: OAuthProviderKey, url: string) => void;
  isSaving: boolean;
  isSaved: boolean;
  isCopied: boolean;
}

export function OAuthProviderCardFooter({
  item,
  isEnabled,
  isReadyToPublish,
  onSave,
  onCopyCallback,
  isSaving,
  isSaved,
  isCopied,
}: OAuthProviderCardFooterProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-3 border-t border-outline-variant/20">
      <div className="flex items-center gap-2 min-w-0">
        <span className="text-[11px] font-bold text-on-surface-variant shrink-0">Callback URL:</span>
        <code className="text-[11px] font-mono bg-surface-container px-2.5 py-1 rounded-lg text-primary truncate" dir="ltr">{item.callbackUrl}</code>
        <button
          type="button"
          onClick={() => onCopyCallback(item.provider, item.callbackUrl)}
          className="p-1.5 rounded-lg bg-surface-container-high hover:bg-surface-container text-on-surface-variant hover:text-primary transition shrink-0 cursor-pointer"
          title={t("admin.oauth.copyCallbackTitle")}
        >
          {isCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-2 shrink-0">
        {!isEnabled && isReadyToPublish && (
          <AppButton type="button" variant="primary" size="sm" isLoading={isSaving} onClick={() => onSave(item.provider, true)} leftIcon={<Save className="w-4 h-4" />}>
            {t("admin.oauth.saveAndEnableBtn")}
          </AppButton>
        )}
        <AppButton type="button" variant={!isEnabled && isReadyToPublish ? "outline" : "primary"} size="sm" isLoading={isSaving} onClick={() => onSave(item.provider)} leftIcon={isSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}>
          {isSaved ? t("admin.oauth.savedBtn") : t("admin.oauth.saveBtn")}
        </AppButton>
      </div>
    </div>
  );
}
