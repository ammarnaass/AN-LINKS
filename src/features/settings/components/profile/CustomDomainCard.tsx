"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import { DnsInstructionsBox } from "./DnsInstructionsBox";
import { CustomDomainSyncWarning } from "./CustomDomainSyncWarning";
import { useCustomDomainState } from "../../hooks/useCustomDomainState";

export function CustomDomainCard() {
  const { t } = useTranslation();
  const {
    domainData, domainInput, setDomainInput, isLoading, isSubmitting,
    confirmRemoveOpen, setConfirmRemoveOpen, hostingSyncWarning, statusMessage,
    handleSaveDomain, handleVerify, handleRemove,
  } = useCustomDomainState();

  if (isLoading) return null;

  const hasDomain = Boolean(domainData?.customDomain);
  const isVerified = Boolean(domainData?.domainVerified);

  return (
    <div className="bg-surface-container-low border border-outline-variant/30 rounded-2xl p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">language</span>
          </div>
          <div>
            <h3 className="text-base font-bold text-on-surface">{t("settings.domainTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("settings.domainSubtitle")}</p>
          </div>
        </div>

        {hasDomain && (
          <div>
            {isVerified ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-primary/10 text-primary border border-primary/20">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                {t("settings.domainVerifiedBadge")}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/10 text-amber-500 border border-amber-500/20">
                <span className="w-2 h-2 rounded-full bg-amber-500" />
                {t("settings.domainPendingBadge")}
              </span>
            )}
          </div>
        )}
      </div>

      {statusMessage && (
        <div className={`p-3.5 rounded-xl text-xs font-medium border ${statusMessage.isError ? "bg-error-container/20 text-error border-error-container/40" : "bg-primary/10 text-primary border-primary/20"}`}>
          {statusMessage.text}
        </div>
      )}

      <CustomDomainSyncWarning visible={hostingSyncWarning} />

      {!hasDomain ? (
        <form onSubmit={handleSaveDomain} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-on-surface mb-1.5">{t("settings.domainInputLabel")}</label>
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder={t("settings.domainInputPlaceholder")}
                value={domainInput}
                onChange={(e) => setDomainInput(e.target.value)}
                dir="ltr"
                className="flex-1 px-4 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface text-sm focus:outline-none focus:border-primary font-mono"
              />
              <button
                type="submit"
                disabled={isSubmitting || !domainInput.trim()}
                className="px-5 py-2.5 rounded-xl bg-primary text-on-primary text-xs font-bold hover:brightness-105 transition-all disabled:opacity-50"
              >
                {isSubmitting ? t("common.saving") : t("settings.domainConnectBtn")}
              </button>
            </div>
            <p className="text-[11px] text-on-surface-variant/80 mt-1.5">{t("settings.domainHint")}</p>
          </div>
        </form>
      ) : (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between p-4 rounded-xl bg-surface-container-lowest border border-outline-variant/30 gap-3">
            <div>
              <span className="text-[11px] text-on-surface-variant block mb-0.5">{t("settings.domainLinkedLabel")}</span>
              <span className="text-sm font-mono font-bold text-on-surface" dir="ltr">{domainData?.customDomain}</span>
            </div>
            <div className="flex items-center gap-2">
              {!isVerified && (
                <button
                  type="button"
                  onClick={handleVerify}
                  disabled={isSubmitting}
                  className="px-3.5 py-1.5 rounded-lg bg-primary text-on-primary text-xs font-bold hover:brightness-105 transition-all disabled:opacity-50"
                >
                  {isSubmitting ? t("settings.domainCheckingDns") : t("settings.domainVerifyDns")}
                </button>
              )}
              <button
                type="button"
                onClick={() => setConfirmRemoveOpen(true)}
                disabled={isSubmitting}
                className="px-3 py-1.5 rounded-lg bg-surface-container-high text-error hover:bg-error-container/20 text-xs font-bold transition-all cursor-pointer"
              >
                {t("settings.domainRemoveBtn")}
              </button>
            </div>
          </div>
          {!isVerified && <DnsInstructionsBox verificationToken={domainData?.verificationToken} />}
        </div>
      )}

      <ConfirmActionModal
        isOpen={confirmRemoveOpen}
        title={t("settings.domainRemoveConfirmTitle")}
        description={t("settings.domainRemoveConfirmDesc")}
        confirmLabel={t("settings.domainRemoveBtn")}
        isLoading={isSubmitting}
        onClose={() => setConfirmRemoveOpen(false)}
        onConfirm={handleRemove}
      />
    </div>
  );
}
