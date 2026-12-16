"use client";

import React, { useMemo, useState } from "react";
import { QrCode, Download, AlertTriangle, ExternalLink, Copy, Check, Globe } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppCard, AppButton } from "@/shared/ui";
import { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";
import { generateCode128Svg } from "../utils/code128";
import { buildVCardPayload } from "../utils/vcard";
import { downloadBlob } from "../utils/nfc-canvas-export.utils";
import { ensurePublicNfcUrl, replaceUrlOrigin } from "../utils/nfc-origin.utils";
import { BarcodeGeneratorCard, computeQrContrastRatio } from "./BarcodeGeneratorCard";

interface BarcodeAndQrPanelProps {
  card: NfcCardConfigDTO;
  liveQrSvg?: string;
  liveQrPng?: string;
  onPatch: (patch: UpdateNfcCardInput) => void;
}

export function BarcodeAndQrPanel({
  card,
  liveQrSvg,
  liveQrPng,
  onPatch,
}: BarcodeAndQrPanelProps) {
  const { t } = useTranslation();
  const [copiedQrUrl, setCopiedQrUrl] = useState(false);
  const [copyError, setCopyError] = useState<string | null>(null);
  const barcodeSvg = useMemo(
    () =>
      generateCode128Svg(card.barcodeValue || `AN-${card.username.toUpperCase()}`, {
        fgColor: "#0f172a",
        bgColor: "#ffffff",
        height: 52,
        showText: true,
      }),
    [card.barcodeValue, card.username]
  );

  const qrSvg = liveQrSvg || card.qrSvgMarkup;
  const qrPng = liveQrPng || card.qrPngDataUrl;
  const contrastRatio = useMemo(
    () => computeQrContrastRatio(card.qrForeground, card.qrBackground),
    [card.qrForeground, card.qrBackground]
  );

  const publicQrUrl = useMemo(() => ensurePublicNfcUrl(card.qrScanUrl), [card.qrScanUrl]);
  const publicHost = useMemo(() => {
    try {
      return new URL(publicQrUrl).host;
    } catch {
      return "anlinks.dev";
    }
  }, [publicQrUrl]);

  const publicProfileUrl = useMemo(() => {
    try {
      const origin = new URL(publicQrUrl).origin;
      return replaceUrlOrigin(`/${card.username}`, origin);
    } catch {
      return `https://anlinks.dev/${card.username}`;
    }
  }, [publicQrUrl, card.username]);

  const handleCopyQrUrl = async () => {
    setCopyError(null);
    try {
      await navigator.clipboard.writeText(publicQrUrl);
      setCopiedQrUrl(true);
      setTimeout(() => setCopiedQrUrl(false), 2000);
    } catch {
      setCopyError(t("nfcStudio.writerCopyErr"));
    }
  };

  const handleDownloadVCard = () => {
    const vcf = buildVCardPayload({
      fullName: card.cardTitle || card.username,
      title: card.cardSubtitle || undefined,
      company: card.vcardCompany || undefined,
      phone: card.vcardPhone || undefined,
      email: card.vcardEmail || undefined,
      profileUrl: publicProfileUrl,
    });
    downloadBlob(vcf, `${card.username}.vcf`, "text/vcard;charset=utf-8");
  };

  return (
    <div className="space-y-5">
      <AppCard className="p-5 sm:p-6 bg-surface-container-low border-outline-variant/25 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold text-on-surface">{t("nfcStudio.qrGeneratorTitle")}</h3>
          </div>
          <span
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/25 text-[11px] font-semibold text-emerald-700 dark:text-emerald-300"
            title={t("nfcStudio.writerProdTitle")}
          >
            <Globe className="w-3 h-3 shrink-0" />
            <span dir="ltr">{publicHost}</span>
          </span>
        </div>

        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <a
              href={publicQrUrl}
              target="_blank"
              rel="noopener noreferrer"
              dir="ltr"
              className="flex-1 min-w-0 inline-flex items-center justify-between gap-2 text-xs font-mono bg-surface-container px-3 py-2 rounded-xl text-primary hover:underline border border-outline-variant/25"
            >
              <span className="truncate">{publicQrUrl}</span>
              <ExternalLink className="w-3.5 h-3.5 shrink-0 opacity-80" />
            </a>
            <AppButton
              type="button"
              variant="outline"
              size="sm"
              onClick={() => void handleCopyQrUrl()}
              leftIcon={copiedQrUrl ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
            >
              {copiedQrUrl ? t("common.copied") : t("nfcStudio.writerCopyLink")}
            </AppButton>
          </div>
          {copyError && <p className="text-[11px] text-error font-semibold">{copyError}</p>}
        </div>

        {contrastRatio < 3.0 && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>{t("nfcStudio.qrLowContrast", { ratio: contrastRatio.toFixed(1) })}</span>
          </div>
        )}

        <div className="flex flex-col sm:flex-row items-center gap-6">
          <div
            className="w-40 h-40 rounded-2xl border border-outline-variant/30 p-3 shadow-md shrink-0 flex items-center justify-center [&>svg]:w-full [&>svg]:h-full"
            style={{ backgroundColor: card.qrBackground }}
            dangerouslySetInnerHTML={{ __html: qrSvg }}
          />

          <div className="flex-1 w-full space-y-4">
            <div className="grid grid-cols-2 gap-3">
              <label className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.qrForeground")}</span>
                <input
                  type="color"
                  value={card.qrForeground}
                  onChange={(e) => onPatch({ qrForeground: e.target.value })}
                  className="w-8 h-6 rounded cursor-pointer bg-transparent border-0"
                />
              </label>
              <label className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.qrBackground")}</span>
                <input
                  type="color"
                  value={card.qrBackground}
                  onChange={(e) => onPatch({ qrBackground: e.target.value })}
                  className="w-8 h-6 rounded cursor-pointer bg-transparent border-0"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-2">
              <a
                href={qrPng}
                download={`${card.username}-qr.png`}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-sm hover:opacity-90 transition"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{t("nfcStudio.downloadPng")}</span>
              </a>
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => downloadBlob(qrSvg, `${card.username}-qr.svg`, "image/svg+xml")}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                {t("nfcStudio.downloadSvgPrint")}
              </AppButton>
            </div>
          </div>
        </div>
      </AppCard>

      <BarcodeGeneratorCard
        card={card}
        barcodeSvg={barcodeSvg}
        onPatch={onPatch}
        onDownloadVCard={handleDownloadVCard}
      />
    </div>
  );
}
