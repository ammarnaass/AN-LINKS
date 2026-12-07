"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

interface DnsInstructionsBoxProps {
  verificationToken?: string | null;
}

export function DnsInstructionsBox({ verificationToken }: DnsInstructionsBoxProps) {
  const { t } = useTranslation();

  return (
    <div className="p-4 rounded-xl bg-surface-container-high/60 border border-outline-variant/30 space-y-3">
      <h4 className="text-xs font-bold text-on-surface flex items-center gap-2">
        <span className="material-symbols-outlined text-[16px] text-primary">dns</span>
        {t("settings.dnsBoxTitle")}
      </h4>

      <div className="space-y-2 text-xs font-mono">
        <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/20 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
          <div>
            <span className="text-primary font-bold me-2">{t("settings.dnsCnameLabel")}</span>
            <span className="text-on-surface-variant">{t("settings.dnsNameLabel")} </span>
            <span className="text-on-surface font-bold">{t("settings.dnsRootOrSub")}</span>
          </div>
          <div>
            <span className="text-on-surface-variant">{t("settings.dnsValueLabel")} </span>
            <span className="text-primary font-bold">cname.anlinks.dev</span>
          </div>
        </div>

        {verificationToken && (
          <div className="p-2.5 rounded-lg bg-surface-container-lowest border border-outline-variant/20 flex flex-col sm:flex-row sm:items-center justify-between gap-1">
            <div>
              <span className="text-primary font-bold me-2">{t("settings.dnsTxtLabel")}</span>
              <span className="text-on-surface-variant">{t("settings.dnsNameLabel")} </span>
              <span className="text-on-surface font-bold">@</span>
            </div>
            <div>
              <span className="text-on-surface-variant">{t("settings.dnsValueLabel")} </span>
              <span className="text-on-surface select-all break-all">
                anlinks-verification={verificationToken}
              </span>
            </div>
          </div>
        )}
      </div>

      <p className="text-[11px] text-on-surface-variant leading-relaxed">
        {t("settings.dnsApexHint")}
      </p>
    </div>
  );
}
