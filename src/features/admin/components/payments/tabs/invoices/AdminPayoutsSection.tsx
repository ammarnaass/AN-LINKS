"use client";

import React, { useEffect, useState, useCallback } from "react";
import { Banknote, CheckCircle2, XCircle, Loader2, RefreshCw, Zap } from "lucide-react";
import { AppCard } from "@/shared/ui";
import { AppBadge } from "@/shared/ui/AppBadge";

interface AdminPayoutRow {
  id: string;
  amount: number;
  currency: string;
  status: string;
  payoutRail?: string | null;
  sarieTxRef?: string | null;
  requestedAt: string;
  transferReference?: string | null;
  user?: {
    username: string;
    email: string;
    payoutProfile?: { bankName: string; iban: string; beneficiaryName: string } | null;
  } | null;
}

export function AdminPayoutsSection() {
  const [requests, setRequests] = useState<AdminPayoutRow[]>([]);
  const [sarieEnabled, setSarieEnabled] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const loadRequests = useCallback(async () => {
    try {
      setLoading(true);
      setActionError(null);
      const res = await fetch("/api/admin/payouts");
      const json = await res.json().catch(() => ({}));
      if (res.ok && json.success) {
        setRequests(json.requests || []);
        setSarieEnabled(Boolean(json.sarieEnabled));
      } else {
        setActionError(json.error || "تعذر تحميل طلبات الصرف");
      }
    } catch {
      setActionError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const handleAction = async (payoutId: string, action: "TRANSFERRED" | "REJECT" | "SARIE_DISPATCH") => {
    setActionError(null);
    let transferReference: string | undefined;
    let rejectionReason: string | undefined;

    if (action === "SARIE_DISPATCH") {
      if (!sarieEnabled) {
        setActionError("التحويل الفوري عبر سريع (SARIE) معطّل في بيئة الإنتاج (Sandbox فقط)؛ استخدم الاعتماد اليدوي.");
        return;
      }
      if (!confirm("تأكيد تنفيذ الصرف الفوري التجريبي (Sandbox SARIE)؟ هذا الإجراء يُقفل الطلب والعمولات المرتبطة به.")) return;
    } else if (action === "TRANSFERRED") {
      const enteredRef = window.prompt("أدخل مرجع الحوالة البنكية اليدوية (اختياري):", `MANUAL-${Date.now().toString().slice(-6)}`);
      if (enteredRef === null) return;
      transferReference = enteredRef.trim() || `MANUAL-${Date.now().toString().slice(-6)}`;
    } else if (action === "REJECT") {
      const enteredReason = window.prompt("سبب رفض طلب السحب (سيُعاد الرصيد لمحفظة المبدع):", "بيانات بنكية غير مكتملة");
      if (enteredReason === null) return;
      rejectionReason = enteredReason.trim() || "مرفوض إدارياً";
    }

    try {
      setBusyId(payoutId);
      const res = await fetch("/api/admin/payouts", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          payoutId,
          action,
          transferReference,
          rejectionReason,
        }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok || !json.success) {
        setActionError(json.error || "تعذر تحديث حالة طلب الصرف");
        return;
      }
      await loadRequests();
    } catch {
      setActionError("فشل الاتصال بالخادم أثناء تنفيذ الإجراء");
    } finally {
      setBusyId(null);
    }
  };

  return (
    <AppCard className="p-5 bg-surface-container-low border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <Banknote className="w-5 h-5 text-primary" />
          <h3 className="text-sm font-black text-on-surface">تسوية وطلبات صرف أرباح المبدعين (Payouts)</h3>
          <AppBadge variant={sarieEnabled ? "warning" : "neutral"} className="text-[10px]">
            {sarieEnabled ? "SARIE: Sandbox / تجريبي" : "SARIE: معطّل بالإنتاج"}
          </AppBadge>
        </div>
        <button
          type="button"
          onClick={loadRequests}
          className="p-1.5 rounded-lg bg-surface-container-high text-on-surface-variant hover:text-on-surface cursor-pointer"
          title="تحديث طلبات الصرف"
        >
          <RefreshCw className={`w-4 h-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {actionError && (
        <div className="p-2.5 rounded-xl bg-error/10 border border-error/25 text-error text-xs font-semibold">
          {actionError}
        </div>
      )}

      {loading ? (
        <div className="py-6 flex justify-center"><Loader2 className="w-5 h-5 animate-spin text-primary" /></div>
      ) : requests.length === 0 ? (
        <p className="text-xs text-on-surface-variant text-center py-4">لا توجد طلبات صرف معلقة أو مسجلة حالياً.</p>
      ) : (
        <div className="space-y-2.5">
          {requests.map((r) => {
            const canAct = r.status === "PENDING" || r.status === "APPROVED";
            const badge = r.status === "TRANSFERRED" ? "success" : r.status === "REJECTED" ? "error" : "warning";
            return (
              <div key={r.id} className="p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/25 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs">
                <div className="space-y-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-on-surface">@{r.user?.username || "creator"}</span>
                    <span className="font-mono font-black text-primary">{r.amount} {r.currency}</span>
                    <AppBadge variant={badge} className="text-[10px]">{r.status}</AppBadge>
                  </div>
                  <div className="text-[11px] text-on-surface-variant">
                    {r.user?.payoutProfile ? `${r.user.payoutProfile.bankName} — ${r.user.payoutProfile.iban} (${r.user.payoutProfile.beneficiaryName})` : "بدون ملف بنكي"}
                  </div>
                </div>
                {canAct && (
                  <div className="flex items-center gap-2 self-end sm:self-center flex-wrap">
                    <button
                      type="button"
                      disabled={busyId === r.id || !sarieEnabled}
                      onClick={() => handleAction(r.id, "SARIE_DISPATCH")}
                      className="px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-bold inline-flex items-center gap-1 cursor-pointer shadow-sm text-[11px]"
                      title={sarieEnabled ? "صرف فوري تجريبي عبر شبكة سريع (Sandbox)" : "صرف سريع (SARIE) معطّل في الإنتاج حتى تفعيل الربط البنكي المباشر"}
                    >
                      <Zap className="w-3.5 h-3.5" /> {sarieEnabled ? "صرف فوري (SARIE تجريبي)" : "SARIE (تجريبي معطّل)"}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, "TRANSFERRED")}
                      className="px-2.5 py-1.5 rounded-lg bg-surface-container-high text-on-surface hover:bg-surface-container-highest font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <CheckCircle2 className="w-3.5 h-3.5" /> اعتماد يدوي
                    </button>
                    <button
                      type="button"
                      disabled={busyId === r.id}
                      onClick={() => handleAction(r.id, "REJECT")}
                      className="px-2.5 py-1.5 rounded-lg bg-error/10 text-error hover:bg-error/20 font-bold inline-flex items-center gap-1 cursor-pointer text-[11px]"
                    >
                      <XCircle className="w-3.5 h-3.5" /> رفض
                    </button>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </AppCard>
  );
}
