"use client";

import React, { useMemo } from "react";
import { QrCode, Download, Barcode, Contact, AlertTriangle } from "lucide-react";
import { AppCard, AppButton, AppInput } from "@/shared/ui";
import { NfcCardConfigDTO, UpdateNfcCardInput } from "../types/nfc.types";
import { generateCode128Svg } from "../utils/code128";
import { buildVCardPayload } from "../utils/vcard";
import { downloadBlob } from "../utils/nfc-canvas-export.utils";

interface BarcodeAndQrPanelProps {
  card: NfcCardConfigDTO;
  liveQrSvg?: string;
  liveQrPng?: string;
  onPatch: (patch: UpdateNfcCardInput) => void;
}

function hexToRgb(hex: string): [number, number, number] | null {
  const clean = hex.trim().replace(/^#/, "");
  if (!/^[0-9a-fA-F]{6}$/.test(clean)) return null;
  return [
    parseInt(clean.slice(0, 2), 16),
    parseInt(clean.slice(2, 4), 16),
    parseInt(clean.slice(4, 6), 16),
  ];
}

function relativeLuminance(rgb: [number, number, number]): number {
  const mapped = rgb.map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  return 0.2126 * mapped[0] + 0.7152 * mapped[1] + 0.0722 * mapped[2];
}

function computeContrastRatio(fgHex: string, bgHex: string): number {
  const fg = hexToRgb(fgHex);
  const bg = hexToRgb(bgHex);
  if (!fg || !bg) return 21;
  const l1 = relativeLuminance(fg);
  const l2 = relativeLuminance(bg);
  return (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
}

export function BarcodeAndQrPanel({
  card,
  liveQrSvg,
  liveQrPng,
  onPatch,
}: BarcodeAndQrPanelProps) {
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
    () => computeContrastRatio(card.qrForeground, card.qrBackground),
    [card.qrForeground, card.qrBackground]
  );
  const barcodeLength = (card.barcodeValue || "").length;

  const publicProfileUrl = useMemo(() => {
    try {
      const origin = new URL(card.nfcTapUrl).origin;
      return `${origin}/${card.username}`;
    } catch {
      return `https://anlinks.dev/${card.username}`;
    }
  }, [card.nfcTapUrl, card.username]);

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
      {/* QR Code Customizer & Exporter */}
      <AppCard className="p-5 sm:p-6 bg-surface-container-low border-outline-variant/25 space-y-5">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <QrCode className="w-4 h-4 text-primary" />
            <h3 className="text-sm font-bold text-on-surface">مولّد كود QR القابل للطباعة</h3>
          </div>
          <span className="text-[11px] font-mono text-on-surface-variant" dir="ltr">
            {card.qrScanUrl}
          </span>
        </div>

        {contrastRatio < 3.0 && (
          <div className="p-3 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-semibold flex items-center gap-2">
            <AlertTriangle className="w-4 h-4 shrink-0" />
            <span>
              تباين ألوان QR منخفض ({contrastRatio.toFixed(1)}:1). يُنصح بزيادة الفرق بين لون الرمز والخلفية لضمان المسح السريع.
            </span>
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
                <span className="text-xs font-semibold text-on-surface">لون الرمز</span>
                <input
                  type="color"
                  value={card.qrForeground}
                  onChange={(e) => onPatch({ qrForeground: e.target.value })}
                  className="w-8 h-6 rounded cursor-pointer bg-transparent border-0"
                />
              </label>
              <label className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-xs font-semibold text-on-surface">لون الخلفية</span>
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
                <span>تحميل PNG عالي الدقة</span>
              </a>
              <AppButton
                type="button"
                variant="outline"
                size="sm"
                onClick={() => downloadBlob(qrSvg, `${card.username}-qr.svg`, "image/svg+xml")}
                leftIcon={<Download className="w-3.5 h-3.5" />}
              >
                تحميل SVG (طباعة)
              </AppButton>
            </div>
          </div>
        </div>
      </AppCard>

      {/* Linear Code128 Barcode */}
      <AppCard className="p-5 sm:p-6 bg-surface-container-low border-outline-variant/25 space-y-4">
        <div className="flex items-center gap-2.5">
          <Barcode className="w-4 h-4 text-primary" />
          <div>
            <h3 className="text-sm font-bold text-on-surface">الباركود الخطي (Code 128 Barcode)</h3>
            <p className="text-xs text-on-surface-variant">
              باركود تسلسلي قياسي لطباعته على البطاقات أو الفواتير ومسحه بأجهزة قراءة الباركود
            </p>
          </div>
        </div>

        <AppInput
          label="قيمة الباركود (أحرف وأرقام إنجليزية — الحد الأقصى 32)"
          value={card.barcodeValue}
          maxLength={32}
          onChange={(e) => onPatch({ barcodeValue: e.target.value.replace(/[^\x20-\x7e]/g, "").slice(0, 32) })}
          placeholder={`AN-${card.username.toUpperCase()}`}
          dir="ltr"
        />

        {barcodeLength > 20 && (
          <p className="text-[11px] text-amber-400 font-semibold">
            ملاحظة طباعية: النصوص الأطول من 20 حرفاً قد تصبح كثيفة جداً على البطاقات العمودية الضيقة.
          </p>
        )}

        <div
          className="w-full max-w-sm mx-auto rounded-2xl bg-white p-3 border border-outline-variant/30 shadow-sm [&>svg]:w-full [&>svg]:h-auto"
          dangerouslySetInnerHTML={{ __html: barcodeSvg }}
        />

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-outline-variant/20">
          <AppButton
            type="button"
            variant="outline"
            size="sm"
            onClick={() =>
              downloadBlob(barcodeSvg, `${card.username}-barcode.svg`, "image/svg+xml")
            }
            leftIcon={<Download className="w-3.5 h-3.5" />}
          >
            تحميل الباركود SVG
          </AppButton>
          <AppButton
            type="button"
            variant="outline"
            size="sm"
            onClick={handleDownloadVCard}
            leftIcon={<Contact className="w-3.5 h-3.5" />}
          >
            تنزيل ملف vCard
          </AppButton>
        </div>
      </AppCard>
    </div>
  );
}
