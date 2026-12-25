"use client";

import React from "react";
import { ShieldCheck, AlertTriangle, Eye, EyeOff } from "lucide-react";
import { AppBadge } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";
import type {
  AdminOAuthProviderDTO,
  OAuthProviderKey,
  ProviderFormState,
} from "../../types/oauth.types";
import { ProviderBrandIcon } from "./ProviderBrandIcon";

interface OAuthProviderCardHeaderProps {
  item: AdminOAuthProviderDTO;
  form: ProviderFormState;
  onChange: (patch: Partial<ProviderFormState>) => void;
  onToggleVisibility: (provider: OAuthProviderKey, showWhenDisabled: boolean) => void;
  isSaving: boolean;
}

export function OAuthProviderCardHeader({
  item,
  form,
  onChange,
  onToggleVisibility,
  isSaving,
}: OAuthProviderCardHeaderProps) {
  const { t } = useTranslation();
  const hasAnySecret = Boolean(form.clientSecret.trim() || item.hasSecret);
  const missingClientIdWithSecret = Boolean(!form.clientId.trim() && hasAnySecret);
  const providerName = t(`admin.oauth.providers.${item.provider}.name`);
  const providerDesc = t(`admin.oauth.providers.${item.provider}.desc`);

  return (
    <>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-11 h-11 rounded-2xl bg-surface-container-high border border-outline-variant/30 flex items-center justify-center shrink-0">
            <ProviderBrandIcon provider={item.provider} />
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h4 className="font-bold text-sm text-on-surface">{providerName || item.displayNameAr}</h4>
              <AppBadge variant={form.isEnabled ? "success" : "neutral"} size="sm">
                {form.isEnabled ? t("admin.oauth.cardEnabledBadge") : t("admin.oauth.cardDisabledBadge")}
              </AppBadge>
              {!form.isEnabled && (
                <AppBadge variant={form.showWhenDisabled ? "warning" : "neutral"} size="sm">
                  {form.showWhenDisabled ? t("admin.oauth.cardPendingBadge") : t("admin.oauth.cardHiddenBadge")}
                </AppBadge>
              )}
              {item.hasSecret && (
                <AppBadge variant="primary" size="sm">
                  <span className="flex items-center gap-1">
                    <ShieldCheck className="w-3 h-3" />
                    <span>{t("admin.oauth.secretSavedBadge")}</span>
                  </span>
                </AppBadge>
              )}
            </div>
            <p className="text-xs text-on-surface-variant mt-0.5">{providerDesc || item.descriptionAr}</p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!form.isEnabled && (
            <button
              type="button"
              disabled={isSaving}
              onClick={() => onToggleVisibility(item.provider, !form.showWhenDisabled)}
              className={`flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer border disabled:opacity-60 ${
                form.showWhenDisabled
                  ? "bg-surface-container border-outline-variant/30 text-on-surface hover:border-primary/40"
                  : "bg-error-container/15 border-error/30 text-error hover:bg-error-container/25"
              }`}
              title={t("admin.oauth.visibilityBtnTitle")}
            >
              {form.showWhenDisabled ? (
                <><EyeOff className="w-3.5 h-3.5" /><span>{t("admin.oauth.hideFromLoginBtn")}</span></>
              ) : (
                <><Eye className="w-3.5 h-3.5" /><span>{t("admin.oauth.showInLoginBtn")}</span></>
              )}
            </button>
          )}

          <button
            type="button" role="switch" aria-checked={form.isEnabled}
            onClick={() => onChange({ isEnabled: !form.isEnabled })}
            className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 border ${
              form.isEnabled ? "bg-primary/15 border-primary/40 text-primary" : "bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
            }`}
          >
            <span className={`w-8 h-5 rounded-full p-0.5 transition-colors flex items-center ${form.isEnabled ? "bg-primary justify-end" : "bg-outline-variant/40 justify-start"}`}>
              <span className="w-3.5 h-3.5 rounded-full bg-white shadow-sm" />
            </span>
            <span>{form.isEnabled ? t("admin.oauth.providerOn") : t("admin.oauth.enableProvider")}</span>
          </button>
        </div>
      </div>

      {missingClientIdWithSecret && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t("admin.oauth.missingClientIdWarn")}</span>
        </div>
      )}
    </>
  );
}
