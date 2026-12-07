"use client";

import React from "react";
import { Copy, Check, Download, Printer, RotateCcw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { NfcDesignSnapshot, NfcOrderDTO } from "@/features/nfc-card/types/nfc-orders.types";
import { NfcCardConfigDTO } from "@/features/nfc-card/types/nfc.types";

export interface AdminNfcOrderRow extends NfcOrderDTO {
  username: string;
  userEmail: string;
}

export function snapshotToCardDto(snap: NfcDesignSnapshot): NfcCardConfigDTO {
  return {
    id: snap.cardCode, cardCode: snap.cardCode, nfcTapUrl: snap.nfcTapUrl, qrScanUrl: snap.qrScanUrl,
    username: snap.username, avatarUrl: snap.avatarUrl, isEnabled: true, cardTitle: snap.cardTitle,
    cardSubtitle: snap.cardSubtitle, material: snap.material, orientation: snap.orientation,
    accentColor: snap.accentColor, customBgColor: snap.customBgColor, customTextColor: snap.customTextColor,
    cardShape: snap.cardShape, cardPattern: snap.cardPattern, showAvatar: snap.showAvatar,
    showNfcIcon: snap.showNfcIcon, showQrOnBack: snap.showQrOnBack, showBarcodeOnBack: snap.showBarcodeOnBack,
    targetMode: "BIO_PAGE", customTargetUrl: "", vcardPhone: "", vcardEmail: "", vcardCompany: "",
    qrForeground: snap.qrForeground, qrBackground: snap.qrBackground, barcodeValue: snap.barcodeValue,
    tapCount: 0, qrScanCount: 0, lastTappedAt: null, qrSvgMarkup: "", qrPngDataUrl: "",
  };
}

interface AdminNfcOrderExpandedRowProps {
  order: AdminNfcOrderRow;
  draftTrack: string;
  updatingId: string | null;
  copiedKey: string | null;
  onDraftChange: (value: string) => void;
  onSaveTracking: () => void;
  onRefund: () => void;
  onCopy: (key: string, value: string) => void;
  onExportSnapshot: (order: AdminNfcOrderRow, side: "front" | "back", format: "png" | "svg") => void;
}

export function AdminNfcOrderExpandedRow({
  order, draftTrack, updatingId, copiedKey, onDraftChange, onSaveTracking, onRefund, onCopy, onExportSnapshot,
}: AdminNfcOrderExpandedRowProps) {
  const { t } = useTranslation();
  const canRefund =
    order.status === "PAID_PENDING_PRINT" || order.status === "PRINTED" || order.status === "IN_TRANSIT";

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

            <div className="pt-2 flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={draftTrack}
                onChange={(e) => onDraftChange(e.target.value)}
                placeholder={t("admin.nfc.trackingPlaceholder")}
                dir="ltr"
                className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-xs font-mono text-on-surface"
              />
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
                      {order.designSnapshot.nfcTapUrl}
                    </code>
                    <button
                      type="button"
                      onClick={() => onCopy(order.id, order.designSnapshot!.nfcTapUrl)}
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
