"use client";

import React, { useEffect, useState, useMemo } from "react";
import QRCode from "qrcode";
import { Wifi, Copy, Check, ExternalLink, Globe, Laptop, AlertTriangle } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppCard, AppButton } from "@/shared/ui";
import { NfcWriterHandoffSection } from "./NfcWriterHandoffSection";

interface NfcWriterBoxProps {
  nfcTapUrl: string;
}

type UrlMode = "prod" | "current";

export function NfcWriterBox({ nfcTapUrl }: NfcWriterBoxProps) {
  const { t } = useTranslation();
  const [webNfcSupported, setWebNfcSupported] = useState(false);
  const [nfcWriteState, setNfcWriteState] = useState<"idle" | "writing" | "done" | "error">("idle");
  const [nfcWriteMsg, setNfcWriteMsg] = useState<string | null>(null);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const [urlMode, setUrlMode] = useState<UrlMode>("prod");
  const [clientOrigin, setClientOrigin] = useState<string>("");
  const [showMobileHandoffQr, setShowMobileHandoffQr] = useState(false);
  const [handoffQrUrl, setHandoffQrUrl] = useState<string>("");

  useEffect(() => {
    setWebNfcSupported(typeof window !== "undefined" && "NDEFReader" in window);
    if (typeof window !== "undefined") {
      setClientOrigin(window.location.origin);
    }
  }, []);

  const parsedServerTap = useMemo(() => {
    try {
      const u = new URL(nfcTapUrl);
      return { origin: u.origin, path: `${u.pathname}${u.search}` };
    } catch {
      return { origin: "", path: nfcTapUrl };
    }
  }, [nfcTapUrl]);

  const effectiveTapUrl = useMemo(() => {
    if (urlMode === "prod") {
      const base = (
        process.env.NEXT_PUBLIC_APP_URL ||
        parsedServerTap.origin ||
        clientOrigin ||
        "https://anlinks.dev"
      ).replace(/\/$/, "");
      return `${base}${parsedServerTap.path}`;
    }
    if (clientOrigin) {
      return `${clientOrigin}${parsedServerTap.path}`;
    }
    return nfcTapUrl;
  }, [urlMode, clientOrigin, parsedServerTap, nfcTapUrl]);

  const isUnsafeLocalOrigin = useMemo(() => {
    return /^http:\/\/|^https?:\/\/(localhost|127\.0\.0\.1|10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/i.test(
      effectiveTapUrl
    );
  }, [effectiveTapUrl]);

  const ndefByteSize = useMemo(() => {
    return new TextEncoder().encode(effectiveTapUrl).length + 5;
  }, [effectiveTapUrl]);

  useEffect(() => {
    if (!showMobileHandoffQr || typeof window === "undefined") return;
    let active = true;
    const programmerUrl = `${window.location.origin}/dashboard/nfc-card`;
    QRCode.toDataURL(programmerUrl, { width: 180, margin: 1, errorCorrectionLevel: "M" })
      .then((url) => {
        if (active) setHandoffQrUrl(url);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [showMobileHandoffQr]);

  const handleCopyTapUrl = async () => {
    setCopyError(null);
    try {
      if (!navigator.clipboard?.writeText) {
        throw new Error("Clipboard unavailable");
      }
      await navigator.clipboard.writeText(effectiveTapUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      setCopiedUrl(false);
      setCopyError(t("nfcStudio.writerCopyErr"));
    }
  };

  const handleWriteNfcTag = async () => {
    if (!webNfcSupported) return;
    setNfcWriteState("writing");
    setNfcWriteMsg(t("nfcStudio.writerWritingMsg"));
    try {
      const NdefCtor = (
        window as unknown as {
          NDEFReader: new () => { write: (msg: unknown) => Promise<void> };
        }
      ).NDEFReader;
      const ndef = new NdefCtor();
      await ndef.write({ records: [{ recordType: "url", data: effectiveTapUrl }] });
      setNfcWriteState("done");
      setNfcWriteMsg(t("nfcStudio.writerDoneMsg"));
    } catch (err) {
      setNfcWriteState("error");
      setNfcWriteMsg(
        err instanceof Error ? err.message : t("nfcStudio.writerErrorMsg")
      );
    }
  };

  return (
    <AppCard className="p-5 sm:p-6 bg-surface-container-low border-outline-variant/25 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <Wifi className="w-4 h-4 text-primary rotate-90" />
          <h3 className="text-sm font-bold text-on-surface">{t("nfcStudio.writerTitle")}</h3>
        </div>

        <div className="inline-flex p-1 rounded-xl bg-surface-container border border-outline-variant/25 text-xs font-semibold">
          <button
            type="button"
            onClick={() => setUrlMode("prod")}
            className={`px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              urlMode === "prod"
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
            title={t("nfcStudio.writerProdTitle")}
          >
            <Globe className="w-3 h-3" />
            <span>{t("nfcStudio.writerProdLabel")}</span>
          </button>
          <button
            type="button"
            onClick={() => setUrlMode("current")}
            className={`px-2.5 py-1 rounded-lg transition flex items-center gap-1.5 cursor-pointer ${
              urlMode === "current"
                ? "bg-primary text-on-primary shadow-sm"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
            title={t("nfcStudio.writerCurrentTitle")}
          >
            <Laptop className="w-3 h-3" />
            <span>{t("nfcStudio.writerCurrentLabel")}</span>
          </button>
        </div>
      </div>

      {isUnsafeLocalOrigin && (
        <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-800 dark:text-amber-300 text-[11px] font-semibold flex items-center gap-2">
          <AlertTriangle className="w-4 h-4 shrink-0" />
          <span>{t("nfcStudio.writerUnsafeOrigin", { origin: effectiveTapUrl.split("/nfc")[0] })}</span>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <code
          className="flex-1 min-w-0 text-xs font-mono bg-surface-container px-3 py-2 rounded-xl text-primary truncate border border-outline-variant/25"
          dir="ltr"
        >
          {effectiveTapUrl}
        </code>
        <AppButton
          type="button"
          variant="outline"
          size="sm"
          onClick={() => void handleCopyTapUrl()}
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
        <span>{t("nfcStudio.writerNdefSize")} <strong className="font-mono text-on-surface">{ndefByteSize} bytes</strong></span>
        <span className={ndefByteSize > 137 ? "text-amber-700 dark:text-amber-400 font-bold" : "text-emerald-700 dark:text-emerald-400"}>
          {ndefByteSize > 137 ? t("nfcStudio.writerNdefWarn") : t("nfcStudio.writerNdefOk")}
        </span>
      </div>

      <NfcWriterHandoffSection
        webNfcSupported={webNfcSupported}
        nfcWriteState={nfcWriteState}
        nfcWriteMsg={nfcWriteMsg}
        showMobileHandoffQr={showMobileHandoffQr}
        handoffQrUrl={handoffQrUrl}
        onToggleMobileHandoffQr={() => setShowMobileHandoffQr((v) => !v)}
        onWriteNfcTag={() => void handleWriteNfcTag()}
      />
    </AppCard>
  );
}
