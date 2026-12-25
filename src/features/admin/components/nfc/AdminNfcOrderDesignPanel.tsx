"use client";

import React from "react";
import { Copy, Check, Download, Printer, Code2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { buildNfcNdefExportPayload } from "@/features/nfc-card";
import type { AdminNfcOrderRow } from "../../types/admin-ops.types";

interface AdminNfcOrderDesignPanelProps {
  order: AdminNfcOrderRow;
  effectiveProgrammedUrl: string;
  copiedKey: string | null;
  onCopy: (key: string, value: string) => void;
  onExportSnapshot: (order: AdminNfcOrderRow, side: "front" | "back", format: "png" | "svg") => void;
}

export function AdminNfcOrderDesignPanel({
  order,
  effectiveProgrammedUrl,
  copiedKey,
  onCopy,
  onExportSnapshot,
}: AdminNfcOrderDesignPanelProps) {
  const { locale, t } = useTranslation();
  const l = (ar: string, en: string, fr: string) => (locale === "en" ? en : locale === "fr" ? fr : ar);
  const ndefJson = JSON.stringify(buildNfcNdefExportPayload(order), null, 2);

  return (
    <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2 text-xs">
      <div className="flex items-center justify-between">
        <span className="font-bold text-on-surface flex items-center gap-1.5">
          <Printer className="w-3.5 h-3.5 text-primary" />
          <span>{t("admin.nfc.designTitle")}</span>
        </span>
        {order.designSnapshot && (
          <span className="font-mono text-[10px] text-primary">
            {order.designSnapshot.material} · {order.designSnapshot.orientation}
          </span>
        )}
      </div>

      {order.designSnapshot ? (
        <>
          <div className="text-on-surface-variant space-y-1">
            <div>
              {t("admin.nfc.cardNameLabel")} <strong className="text-on-surface">{order.designSnapshot.cardTitle}</strong>{" "}
              {order.designSnapshot.cardSubtitle ? `— ${order.designSnapshot.cardSubtitle}` : ""}
            </div>
            <div className="flex items-center gap-2">
              <span>{t("admin.nfc.nfcUrlLabel")}</span>
              <code className="px-2 py-0.5 rounded bg-surface-container-low font-mono text-[10px] text-primary truncate max-w-[220px]" dir="ltr">
                {effectiveProgrammedUrl}
              </code>
              <button
                type="button"
                onClick={() => onCopy(order.id, effectiveProgrammedUrl)}
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-high text-[10px] font-bold cursor-pointer"
              >
                {copiedKey === order.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                <span>{t("common.copy")}</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 pt-1">
            <button type="button" onClick={() => onExportSnapshot(order, "front", "png")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/15 text-primary text-[11px] font-bold cursor-pointer">
              <Download className="w-3 h-3" /><span>{t("admin.nfc.frontPng")}</span>
            </button>
            <button type="button" onClick={() => onExportSnapshot(order, "back", "png")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/15 text-primary text-[11px] font-bold cursor-pointer">
              <Download className="w-3 h-3" /><span>{t("admin.nfc.backPng")}</span>
            </button>
            <button type="button" onClick={() => onExportSnapshot(order, "front", "svg")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface text-[11px] font-bold cursor-pointer">
              <Download className="w-3 h-3" /><span>{t("admin.nfc.frontSvg")}</span>
            </button>
            <button type="button" onClick={() => onExportSnapshot(order, "back", "svg")} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface text-[11px] font-bold cursor-pointer">
              <Download className="w-3 h-3" /><span>{t("admin.nfc.backSvg")}</span>
            </button>
            <button
              type="button"
              onClick={() => onCopy(`${order.id}:ndef`, ndefJson)}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary/15 text-secondary text-[11px] font-bold cursor-pointer"
            >
              {copiedKey === `${order.id}:ndef` ? <Check className="w-3 h-3 text-emerald-400" /> : <Code2 className="w-3 h-3" />}
              <span>{l("نسخ حمولة NDEF", "Copy NDEF JSON", "Copier NDEF")}</span>
            </button>
          </div>
        </>
      ) : (
        <p className="text-on-surface-variant text-[11px]">{t("admin.nfc.noSnapshot")}</p>
      )}
    </div>
  );
}
