"use client";

import React from "react";
import { Copy, Check, Download, Printer, RotateCcw, Code2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { buildNfcNdefExportPayload } from "@/features/nfc-card";
import type { AdminNfcOrderRow } from "../../types/admin-ops.types";

interface AdminNfcOrderExpandedRowProps {
  order: AdminNfcOrderRow;
  draftTrack: string;
  draftTrackUrl: string;
  updatingId: string | null;
  copiedKey: string | null;
  onDraftChange: (value: string) => void;
  onTrackingUrlChange: (value: string) => void;
  onSaveTracking: () => void;
  onRefund: () => void;
  onCopy: (key: string, value: string) => void;
  onExportSnapshot: (order: AdminNfcOrderRow, side: "front" | "back", format: "png" | "svg") => void;
}

export function AdminNfcOrderExpandedRow({
  order, draftTrack, draftTrackUrl, updatingId, copiedKey, onDraftChange, onTrackingUrlChange, onSaveTracking, onRefund, onCopy, onExportSnapshot,
}: AdminNfcOrderExpandedRowProps) {
  const { locale, t } = useTranslation();
  const l = (ar: string, en: string, fr: string) => (locale === "en" ? en : locale === "fr" ? fr : ar);
  const canRefund =
    order.status === "PAID_PENDING_PRINT" || order.status === "PRINTED" || order.status === "IN_TRANSIT";
  const effectiveProgrammedUrl = order.programmedUrl || order.designSnapshot?.nfcTapUrl || "";
  const ndefJson = JSON.stringify(buildNfcNdefExportPayload(order), null, 2);

  return (
    <tr className="bg-surface-container/30">
      <td colSpan={6} className="p-4 space-y-4">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 space-y-1.5 text-xs">
            <div className="font-bold text-on-surface">{t("admin.nfc.deliveryTitle")}</div>
            <div className="text-on-surface-variant">
              {t("admin.nfc.phoneLabel")}{" "}
              <span className="font-mono text-on-surface" dir="ltr">{order.phoneNumber}</span>
            </div>
            <div className="text-on-surface-variant">
              {t("admin.nfc.addressLabel")} {order.country} — {order.city}
              {order.district ? ` — ${t("admin.nfc.districtPrefix")} ${order.district}` : ""} — {order.streetAddress}
              {order.postalCode ? ` (${t("admin.nfc.postalPrefix")} ${order.postalCode})` : ""}
            </div>
            <div className="flex flex-wrap items-center gap-2 text-on-surface-variant">
              <span>{l("الكمية:", "Qty:", "Qté :")} <strong className="text-on-surface font-mono">×{order.quantity ?? 1}</strong></span>
              {order.couponCode && (
                <span className="px-1.5 py-0.5 rounded bg-emerald-500/15 text-emerald-400 font-mono text-[10px] font-bold">
                  {order.couponCode}
                </span>
              )}
            </div>
            {order.orderNotes && (
              <div className="p-2 rounded-lg bg-surface-container-low border border-outline-variant/15 text-[11px] text-on-surface-variant">
                <strong className="text-on-surface">{l("ملاحظات الطلب:", "Order notes:", "Notes :")}</strong> {order.orderNotes}
              </div>
            )}

            <div className="pt-2 space-y-2">
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={draftTrack}
                  onChange={(e) => onDraftChange(e.target.value)}
                  placeholder={t("admin.nfc.trackingPlaceholder")}
                  dir="ltr"
                  className="flex-1 min-w-[160px] px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-xs font-mono text-on-surface"
                />
                <input
                  type="url"
                  value={draftTrackUrl}
                  onChange={(e) => onTrackingUrlChange(e.target.value)}
                  placeholder="https://tracking.carrier.com/..."
                  dir="ltr"
                  className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-xs font-mono text-on-surface"
                />
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={updatingId === order.id || !draftTrack.trim()}
                  onClick={onSaveTracking}
                  className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-[11px] font-bold cursor-pointer disabled:opacity-50"
                >
                  {t("admin.nfc.saveTrackingBtn")}
                </button>
                {canRefund && (
                  <button
                    type="button"
                    disabled={updatingId === order.id}
                    onClick={onRefund}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-error/15 text-error text-[11px] font-bold cursor-pointer disabled:opacity-50"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{t("admin.nfc.refundBtn")}</span>
                  </button>
                )}
              </div>
            </div>
          </div>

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
        </div>
      </td>
    </tr>
  );
}
