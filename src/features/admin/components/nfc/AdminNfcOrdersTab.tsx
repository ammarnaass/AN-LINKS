"use client";

import React, { useEffect, useState } from "react";
import { Package, RefreshCw, Loader2, ChevronDown, ChevronUp, Copy, Check, Download, Printer } from "lucide-react";
import { NfcDesignSnapshot, NfcOrderDTO } from "@/features/nfc-card/types/nfc-orders.types";
import { NfcCardConfigDTO } from "@/features/nfc-card/types/nfc.types";
import {
  exportNfcCardToHighResPng,
  exportNfcCardToSvg,
} from "@/features/nfc-card/utils/nfc-canvas-export.utils";

interface AdminNfcOrderRow extends NfcOrderDTO {
  username: string;
  userEmail: string;
}

const ORDER_STATUSES = [
  "PENDING_PAYMENT",
  "PAID_PENDING_PRINT",
  "PRINTED",
  "IN_TRANSIT",
  "DELIVERED",
  "CANCELLED",
];

const STATUS_LABELS: Record<string, string> = {
  ALL: "الكل",
  PENDING_PAYMENT: "بانتظار الدفع",
  PAID_PENDING_PRINT: "مدفوع — للطباعة",
  PRINTED: "تمت الطباعة",
  IN_TRANSIT: "قيد الشحن",
  DELIVERED: "تم التسليم",
  CANCELLED: "ملغي",
};

function snapshotToCardDto(snap: NfcDesignSnapshot): NfcCardConfigDTO {
  return {
    id: snap.cardCode,
    cardCode: snap.cardCode,
    nfcTapUrl: snap.nfcTapUrl,
    qrScanUrl: snap.qrScanUrl,
    username: snap.username,
    avatarUrl: snap.avatarUrl,
    isEnabled: true,
    cardTitle: snap.cardTitle,
    cardSubtitle: snap.cardSubtitle,
    material: snap.material,
    orientation: snap.orientation,
    accentColor: snap.accentColor,
    customBgColor: snap.customBgColor,
    customTextColor: snap.customTextColor,
    cardShape: snap.cardShape,
    cardPattern: snap.cardPattern,
    showAvatar: snap.showAvatar,
    showNfcIcon: snap.showNfcIcon,
    showQrOnBack: snap.showQrOnBack,
    showBarcodeOnBack: snap.showBarcodeOnBack,
    targetMode: "BIO_PAGE",
    customTargetUrl: "",
    vcardPhone: "",
    vcardEmail: "",
    vcardCompany: "",
    qrForeground: snap.qrForeground,
    qrBackground: snap.qrBackground,
    barcodeValue: snap.barcodeValue,
    tapCount: 0,
    qrScanCount: 0,
    lastTappedAt: null,
    qrSvgMarkup: "",
    qrPngDataUrl: "",
  };
}

export function AdminNfcOrdersTab() {
  const [orders, setOrders] = useState<AdminNfcOrderRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [trackingDrafts, setTrackingDrafts] = useState<Record<string, string>>({});
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadOrders = (filter = statusFilter) => {
    setLoading(true);
    setError(null);
    const qs = filter && filter !== "ALL" ? `?status=${encodeURIComponent(filter)}` : "";
    fetch(`/api/admin/nfc-orders${qs}`)
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!r.ok || !d?.success) {
          setError(d?.error || "تعذر تحميل طلبات بطاقات NFC");
          return;
        }
        const rows: AdminNfcOrderRow[] = d.orders || [];
        setOrders(rows);
        setTrackingDrafts((prev) => {
          const next = { ...prev };
          for (const row of rows) {
            if (next[row.id] === undefined) next[row.id] = row.trackingNumber || "";
          }
          return next;
        });
      })
      .catch(() => setError("تعذر الاتصال بالخادم"))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadOrders(statusFilter);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const handlePatchOrder = async (id: string, payload: { status?: string; trackingNumber?: string }) => {
    setUpdatingId(id);
    setError(null);
    try {
      const res = await fetch(`/api/admin/nfc-orders/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success || !d.order) {
        setError(d?.error || "تعذر تحديث حالة الطلب");
        return;
      }
      setOrders((prev) =>
        prev.map((o) =>
          o.id === id ? { ...o, status: d.order.status, trackingNumber: d.order.trackingNumber } : o
        )
      );
      if (d.order.trackingNumber) {
        setTrackingDrafts((prev) => ({ ...prev, [id]: d.order.trackingNumber }));
      }
    } catch {
      setError("خطأ في الاتصال بالخادم أثناء تحديث الطلب");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCopy = (key: string, value: string) => {
    navigator.clipboard?.writeText(value).catch(() => {});
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 1800);
  };

  const handleExportSnapshot = async (
    order: AdminNfcOrderRow,
    side: "front" | "back",
    format: "png" | "svg"
  ) => {
    if (!order.designSnapshot) return;
    const cardDto = snapshotToCardDto(order.designSnapshot);
    const filename = `${order.username || "card"}-${order.id.slice(-6)}-${side}.${format}`;
    const res =
      format === "png"
        ? await exportNfcCardToHighResPng(cardDto, side, filename, { includeBleed: true, includeCropMarks: true })
        : await exportNfcCardToSvg(cardDto, side, filename, { includeBleed: true, includeCropMarks: true });
    if (!res.ok) {
      setError(res.error || "تعذر تصدير ملف الطباعة للطلب");
    }
  };

  return (
    <div className="space-y-4 font-cairo" dir="rtl">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-2xl bg-surface-container-low border border-outline-variant/30">
        <div className="flex items-center gap-2.5">
          <Package className="w-5 h-5 text-primary" />
          <div>
            <h3 className="text-sm font-bold text-on-surface">إدارة طلبات بطاقات NFC الفيزيائية</h3>
            <p className="text-xs text-on-surface-variant">متابعة الطباعة والتجهيز والشحن وإدخال أرقام التتبع الحقيقية</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => loadOrders(statusFilter)}
          className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          <RefreshCw className="w-3.5 h-3.5" />
          <span>تحديث</span>
        </button>
      </div>

      {/* Status Filters */}
      <div className="flex flex-wrap gap-1.5">
        {["ALL", ...ORDER_STATUSES].map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setStatusFilter(st)}
            className={`px-3 py-1.5 rounded-xl text-[11px] font-bold border transition cursor-pointer ${
              statusFilter === st
                ? "bg-primary text-on-primary border-primary"
                : "bg-surface-container-low text-on-surface-variant border-outline-variant/25 hover:text-on-surface"
            }`}
          >
            {STATUS_LABELS[st] || st}
          </button>
        ))}
      </div>

      {error && (
        <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-semibold">
          {error}
        </div>
      )}

      {loading ? (
        <div className="py-12 flex justify-center text-xs text-on-surface-variant gap-2">
          <Loader2 className="w-4 h-4 animate-spin text-primary" />
          <span>جارٍ تحميل طلبات NFC...</span>
        </div>
      ) : orders.length === 0 ? (
        <div className="p-8 rounded-2xl bg-surface-container-low border border-outline-variant/30 text-center text-xs text-on-surface-variant">
          لا توجد طلبات بطاقات NFC مطابقة لهذا التصنيف.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-outline-variant/30 bg-surface-container-low">
          <table className="w-full text-right text-xs">
            <thead className="bg-surface-container/80 text-on-surface-variant border-b border-outline-variant/30">
              <tr>
                <th className="py-3 px-4 font-bold">المستفيد</th>
                <th className="py-3 px-4 font-bold">الوجهة والناقل</th>
                <th className="py-3 px-4 font-bold">رقم التتبع</th>
                <th className="py-3 px-4 font-bold">الإجمالي</th>
                <th className="py-3 px-4 font-bold">الحالة</th>
                <th className="py-3 px-4 font-bold">التفاصيل</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-outline-variant/20">
              {orders.map((ord) => {
                const isExpanded = expandedId === ord.id;
                const draftTrack = trackingDrafts[ord.id] ?? ord.trackingNumber ?? "";

                return (
                  <React.Fragment key={ord.id}>
                    <tr className="hover:bg-surface-container/40">
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-1.5">
                          <p className="font-bold text-on-surface">{ord.recipientName}</p>
                          {ord.isSandbox && (
                            <span className="px-1.5 py-0.5 rounded bg-amber-500/15 text-amber-400 text-[10px] font-bold">
                              تجريبي
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-on-surface-variant font-mono" dir="ltr">
                          @{ord.username || ord.userEmail}
                        </p>
                      </td>
                      <td className="py-3 px-4 text-on-surface-variant">
                        {ord.country} · {ord.city} · <span className="font-mono">{ord.carrier}</span>
                      </td>
                      <td className="py-3 px-4 font-mono text-[11px]" dir="ltr">
                        {ord.trackingNumber || "—"}
                      </td>
                      <td className="py-3 px-4 font-mono font-bold text-emerald-400">
                        {ord.amountTotal.toFixed(2)} {ord.currency}
                      </td>
                      <td className="py-3 px-4">
                        <select
                          aria-label={`حالة الطلب ${ord.id}`}
                          disabled={updatingId === ord.id}
                          value={ord.status}
                          onChange={(e) =>
                            void handlePatchOrder(ord.id, {
                              status: e.target.value,
                              trackingNumber: draftTrack.trim() || undefined,
                            })
                          }
                          className="px-2.5 py-1.5 rounded-xl bg-surface-container border border-outline-variant/30 text-xs font-semibold text-on-surface"
                        >
                          {ORDER_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              {STATUS_LABELS[st] || st}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3 px-4">
                        <button
                          type="button"
                          onClick={() => setExpandedId(isExpanded ? null : ord.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/25 text-[11px] font-bold text-on-surface hover:border-primary/40 cursor-pointer"
                        >
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                          <span>التنفيذ</span>
                        </button>
                      </td>
                    </tr>

                    {isExpanded && (
                      <tr className="bg-surface-container/30">
                        <td colSpan={6} className="p-4 space-y-4">
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {/* Shipping Address & Phone */}
                            <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 space-y-1.5 text-xs">
                              <div className="font-bold text-on-surface">بيانات التوصيل والاتصال</div>
                              <div className="text-on-surface-variant">
                                الجوال:{" "}
                                <span className="font-mono text-on-surface" dir="ltr">
                                  {ord.phoneNumber}
                                </span>
                              </div>
                              <div className="text-on-surface-variant">
                                العنوان: {ord.country} — {ord.city}
                                {ord.district ? ` — حي ${ord.district}` : ""} — {ord.streetAddress}
                                {ord.postalCode ? ` (ص.ب: ${ord.postalCode})` : ""}
                              </div>

                              <div className="pt-2 flex flex-wrap items-center gap-2">
                                <input
                                  type="text"
                                  value={draftTrack}
                                  onChange={(e) =>
                                    setTrackingDrafts((prev) => ({ ...prev, [ord.id]: e.target.value }))
                                  }
                                  placeholder="أدخل بوليصة / رقم التتبع الحقيقي"
                                  dir="ltr"
                                  className="flex-1 min-w-[180px] px-2.5 py-1.5 rounded-lg bg-surface-container-low border border-outline-variant/30 text-xs font-mono text-on-surface"
                                />
                                <button
                                  type="button"
                                  disabled={updatingId === ord.id || !draftTrack.trim()}
                                  onClick={() =>
                                    void handlePatchOrder(ord.id, {
                                      trackingNumber: draftTrack.trim(),
                                      status: ord.status === "PRINTED" ? "IN_TRANSIT" : ord.status,
                                    })
                                  }
                                  className="px-3 py-1.5 rounded-lg bg-primary text-on-primary text-[11px] font-bold cursor-pointer disabled:opacity-50"
                                >
                                  حفظ رقم التتبع
                                </button>
                              </div>
                            </div>

                            {/* Design Snapshot & Print Export */}
                            <div className="p-3.5 rounded-xl bg-surface-container border border-outline-variant/20 space-y-2 text-xs">
                              <div className="flex items-center justify-between">
                                <span className="font-bold text-on-surface flex items-center gap-1.5">
                                  <Printer className="w-3.5 h-3.5 text-primary" />
                                  <span>مواصفات التصميم المحفوظة لحظة الطلب</span>
                                </span>
                                {ord.designSnapshot && (
                                  <span className="font-mono text-[10px] text-primary">
                                    {ord.designSnapshot.material} · {ord.designSnapshot.orientation}
                                  </span>
                                )}
                              </div>

                              {ord.designSnapshot ? (
                                <>
                                  <div className="text-on-surface-variant space-y-1">
                                    <div>
                                      الاسم: <strong className="text-on-surface">{ord.designSnapshot.cardTitle}</strong>{" "}
                                      {ord.designSnapshot.cardSubtitle ? `— ${ord.designSnapshot.cardSubtitle}` : ""}
                                    </div>
                                    <div className="flex items-center gap-2">
                                      <span>رابط برمجة NFC:</span>
                                      <code className="px-2 py-0.5 rounded bg-surface-container-low font-mono text-[10px] text-primary truncate max-w-[220px]" dir="ltr">
                                        {ord.designSnapshot.nfcTapUrl}
                                      </code>
                                      <button
                                        type="button"
                                        onClick={() => handleCopy(ord.id, ord.designSnapshot!.nfcTapUrl)}
                                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-high text-[10px] font-bold cursor-pointer"
                                      >
                                        {copiedKey === ord.id ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                                        <span>نسخ</span>
                                      </button>
                                    </div>
                                  </div>

                                  <div className="flex flex-wrap gap-1.5 pt-1">
                                    <button
                                      type="button"
                                      onClick={() => void handleExportSnapshot(ord, "front", "png")}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/15 text-primary text-[11px] font-bold cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>أمامي PNG</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleExportSnapshot(ord, "back", "png")}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/15 text-primary text-[11px] font-bold cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>خلفي PNG</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleExportSnapshot(ord, "front", "svg")}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface text-[11px] font-bold cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>أمامي SVG</span>
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => void handleExportSnapshot(ord, "back", "svg")}
                                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-surface-container-high text-on-surface text-[11px] font-bold cursor-pointer"
                                    >
                                      <Download className="w-3 h-3" />
                                      <span>خلفي SVG</span>
                                    </button>
                                  </div>
                                </>
                              ) : (
                                <p className="text-on-surface-variant text-[11px]">
                                  لا توجد لقطة تصميم محفوظة لهذا الطلب (طلب قديم قبل الترقية).
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
