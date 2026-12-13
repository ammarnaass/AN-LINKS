"use client";

import React from "react";
import { Copy, Check, ExternalLink } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton } from "@/shared/ui";

/** Displays tap URL bar with copy, open-test-tab, and NDEF payload byte meter. */
export function NfcWriterUrlBar({
  effectiveTapUrl,
  copiedUrl,
  copyError,
  ndefByteSize,
  onCopy,
}: {
  effectiveTapUrl: string;
  copiedUrl: boolean;
  copyError: string | null;
  ndefByteSize: number;
  onCopy: () => void;
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="flex flex-wrap items-center gap-2">
        <code className="flex-1 min-w-0 text-xs font-mono bg-surface-container px-3 py-2 rounded-xl text-primary truncate border border-outline-variant/25" dir="ltr">
          {effectiveTapUrl}
        </code>
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          onClick={onCopy}
          leftIcon={copiedUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
        >
          {copiedUrl ? t("common.copied") : t("nfcStudio.writerCopyLink")}
        </AppButton>
        <a
          href={effectiveTapUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-surface-container-high hover:bg-surface-container text-xs font-semibold text-on-surface transition"
        >
          <ExternalLink className="w-3.5 h-3.5" />
          <span>{t("nfcStudio.writerTestBtn")}</span>
        </a>
      </div>

      {copyError && <p className="text-[11px] text-error font-semibold">{copyError}</p>}

      <div className="flex items-center justify-between text-[11px] text-on-surface-variant px-1">
        <span>
          {t("nfcStudio.writerNdefSize")} <strong className="font-mono text-on-surface">{ndefByteSize} bytes</strong>
        </span>
        <span className={ndefByteSize > 137 ? "text-amber-700 dark:text-amber-400 font-bold" : "text-emerald-700 dark:text-emerald-400"}>
          {ndefByteSize > 137 ? t("nfcStudio.writerNdefWarn") : t("nfcStudio.writerNdefOk")}
        </span>
      </div>
    </>
  );
}
