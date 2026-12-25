"use client";

import React from "react";
import { AlertCircle } from "lucide-react";
import { AppCard, AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import { AdminOAuthProviderDTO, OAuthProviderKey, ProviderFormState } from "../../types/oauth.types";
import { OAuthProviderCardHeader } from "./OAuthProviderCardHeader";
import { OAuthProviderCardFooter } from "./OAuthProviderCardFooter";

interface OAuthProviderCardProps {
  item: AdminOAuthProviderDTO;
  form: ProviderFormState;
  cardError?: string | null;
  onChange: (patch: Partial<ProviderFormState>) => void;
  onSave: (provider: OAuthProviderKey, overrideEnabled?: boolean) => void;
  onToggleVisibility: (provider: OAuthProviderKey, showWhenDisabled: boolean) => void;
  onCopyCallback: (provider: OAuthProviderKey, url: string) => void;
  isSaving: boolean;
  isSaved: boolean;
  isCopied: boolean;
}

export function OAuthProviderCard({
  item, form, cardError, onChange, onSave, onToggleVisibility, onCopyCallback, isSaving, isSaved, isCopied,
}: OAuthProviderCardProps) {
  const { t } = useTranslation();
  const hasAnySecret = Boolean(form.clientSecret.trim() || item.hasSecret);
  const isReadyToPublish = Boolean(form.clientId.trim() && hasAnySecret);

  return (
    <AppCard className="p-6 bg-surface-container-low border-outline-variant/30 space-y-5">
      <OAuthProviderCardHeader
        item={item}
        form={form}
        onChange={onChange}
        onToggleVisibility={onToggleVisibility}
        isSaving={isSaving}
      />

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <AppInput
          label={item.provider === "apple" ? "Services ID (Client ID)" : "Client ID / App ID"}
          value={form.clientId}
          onChange={(e) => onChange({ clientId: e.target.value })}
          placeholder={item.provider === "google" ? "123456-xxx.apps.googleusercontent.com" : t("admin.oauth.idPlaceholder")}
          dir="ltr"
        />
        <AppInput
          label={item.provider === "apple" ? "Client Secret / JWT Private Key" : "Client Secret / App Secret"}
          type="password"
          value={form.clientSecret}
          onChange={(e) => onChange({ clientSecret: e.target.value })}
          placeholder={item.secretPreview || t("admin.oauth.secretPlaceholder")}
          helperText={item.hasSecret ? t("admin.oauth.secretHelper") : undefined}
          dir="ltr"
        />
      </div>

      {item.provider === "apple" && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <AppInput label="Apple Team ID" value={form.teamId} onChange={(e) => onChange({ teamId: e.target.value })} placeholder={t("admin.oauth.teamIdPlaceholder")} dir="ltr" />
          <AppInput label="Apple Key ID" value={form.keyId} onChange={(e) => onChange({ keyId: e.target.value })} placeholder={t("admin.oauth.keyIdPlaceholder")} dir="ltr" />
        </div>
      )}

      {cardError && (
        <div className="p-3 rounded-xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{cardError}</span>
        </div>
      )}

      <OAuthProviderCardFooter
        item={item}
        isEnabled={form.isEnabled}
        isReadyToPublish={isReadyToPublish}
        onSave={onSave}
        onCopyCallback={onCopyCallback}
        isSaving={isSaving}
        isSaved={isSaved}
        isCopied={isCopied}
      />
    </AppCard>
  );
}
