"use client";

import React from "react";
import { KeyRound, AlertCircle, Lock } from "lucide-react";
import { AppBadge } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { OAuthProviderCard } from "./oauth/OAuthProviderCard";
import { OAuthVisibilityBar } from "./oauth/OAuthVisibilityBar";
import { useAdminOAuthProviders } from "../hooks/useAdminOAuthProviders";

export function AdminAuthProvidersTab() {
  const { t, locale, direction } = useTranslation();
  const {
    providers, forms, setForms, isLoading, savingKey, savedKey, copiedKey,
    globalError, cardErrors, setCardErrors, handleSaveProvider, handleToggleVisibility,
    handleBulkVisibility, handleCopyCallback,
  } = useAdminOAuthProviders(t);

  if (isLoading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-20 rounded-2xl bg-surface-container-low" />
        <div className="h-52 rounded-2xl bg-surface-container-low" />
      </div>
    );
  }

  return (
    <div className={`space-y-5 ${getFontClass(locale)}`} dir={direction}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-5 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center shrink-0">
            <KeyRound className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-on-surface">{t("admin.oauth.title")}</h3>
            <p className="text-xs text-on-surface-variant">{t("admin.oauth.subtitle")}</p>
          </div>
        </div>
        <AppBadge variant="success" size="sm">
          <span className="flex items-center gap-1">
            <Lock className="w-3 h-3" />
            <span>{t("admin.oauth.encryptionBadge")}</span>
          </span>
        </AppBadge>
      </div>

      <OAuthVisibilityBar
        providers={providers}
        isBusy={savingKey !== null}
        onToggleBulk={(nextShow) => void handleBulkVisibility(nextShow)}
      />

      {globalError && (
        <div className="p-3.5 rounded-2xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{globalError}</span>
        </div>
      )}

      <div className="grid grid-cols-1 gap-5">
        {providers.map((item) => {
          const form = forms[item.provider] || {
            isEnabled: item.isEnabled,
            showWhenDisabled: item.showWhenDisabled !== false,
            clientId: item.clientId,
            clientSecret: "",
            teamId: "",
            keyId: "",
          };
          return (
            <OAuthProviderCard
              key={item.provider}
              item={item}
              form={form}
              cardError={cardErrors[item.provider]}
              onChange={(patch) => {
                setCardErrors((prev) => ({ ...prev, [item.provider]: null }));
                setForms((prev) => ({ ...prev, [item.provider]: { ...form, ...patch } }));
              }}
              onSave={handleSaveProvider}
              onToggleVisibility={handleToggleVisibility}
              onCopyCallback={handleCopyCallback}
              isSaving={savingKey === item.provider || savingKey === "bulk"}
              isSaved={savedKey === item.provider}
              isCopied={copiedKey === item.provider}
            />
          );
        })}
      </div>
    </div>
  );
}
