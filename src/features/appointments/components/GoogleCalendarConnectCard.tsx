"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Calendar, CheckCircle2, AlertCircle, RefreshCw, Unlink, ExternalLink, Video, ShieldCheck } from "lucide-react";
import { CalendarIntegrationDTO } from "../types/calendar-sync.types";

export function GoogleCalendarConnectCard() {
  const [integration, setIntegration] = useState<CalendarIntegrationDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fetchStatus = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch("/api/appointments/calendar/status");
      const data = await res.json();
      if (res.ok && data.success) {
        setIntegration(data.status || data.integration || null);
      } else {
        setError(data.error || "فشل جلب حالة الربط");
      }
    } catch {
      setError("تعذر الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchStatus();
  }, [fetchStatus]);

  const handleConnect = async () => {
    try {
      setActionLoading(true);
      setError(null);
      const res = await fetch("/api/appointments/calendar/connect");
      const data = await res.json();
      if (data.success && data.authUrl) {
        window.location.href = data.authUrl;
      } else {
        setError(data.error || "فشل بدء جلسة الربط مع Google");
        setActionLoading(false);
      }
    } catch {
      setError("تعذر بدء الاتصال مع Google");
      setActionLoading(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm("هل أنت متأكد من رغبتك في إلغاء ربط حساب Google Calendar؟ ستتوقف المزامنة التلقائية.")) {
      return;
    }
    try {
      setActionLoading(true);
      setError(null);
      const res = await fetch("/api/appointments/calendar/disconnect", { method: "POST" });
      const data = await res.json();
      if (data.success) {
        await fetchStatus();
      } else {
        setError(data.error || "فشل إلغاء الربط");
      }
    } catch {
      setError("تعذر تنفيذ طلب إلغاء الربط");
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="bg-surface-container border border-outline-variant/30 rounded-2xl p-5 sm:p-6 space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-2xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary shrink-0">
            <Calendar className="w-6 h-6" />
          </div>
          <div>
            <h3 className="text-base sm:text-lg font-bold text-on-surface">مزامنة تقويم Google (Google Calendar)</h3>
            <p className="text-xs text-on-surface-variant mt-0.5">
              مزامنة ثنائية الاتجاه لمنع التعارضات المزدوجة وتوليد اجتماعات Google Meet تلقائياً
            </p>
          </div>
        </div>

        {integration?.isConnected && (
          <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 text-xs font-bold self-start sm:self-auto">
            <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
            متصل ونشط
          </div>
        )}
      </div>

      {error && (
        <div className="p-3.5 rounded-xl bg-error/10 border border-error/20 flex items-center gap-2.5 text-xs text-error">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="py-8 flex flex-col items-center justify-center gap-2 text-on-surface-variant text-xs">
          <RefreshCw className="w-5 h-5 animate-spin text-primary" />
          <span>جارٍ فحص حالة الربط مع Google...</span>
        </div>
      ) : integration?.isConnected ? (
        <div className="space-y-5">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1">
              <span className="text-[11px] text-on-surface-variant font-medium">البريد الإلكتروني المرتبط</span>
              <p className="text-xs font-bold text-on-surface break-all">{integration.email || "حساب Google متصل"}</p>
            </div>
            <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1">
              <span className="text-[11px] text-on-surface-variant font-medium">حالة فحص التعارض (FreeBusy)</span>
              <p className="text-xs font-bold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-3.5 h-3.5" /> حجب الفترات المشغولة فورياً
              </p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-surface-container-low border border-outline-variant/20 space-y-2">
            <h4 className="text-xs font-bold text-on-surface flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-primary" /> ميزات المزامنة النشطة حالياً:
            </h4>
            <ul className="text-xs text-on-surface-variant space-y-1.5 list-disc list-inside">
              <li>يتم فحص أوقات انشغالك على Google وحجبها تلقائياً من مواعيدك المتاحة للجمهور.</li>
              <li>يتم إنشاء حدث جديد في تقويمك عند تأكيد أي حجز استشارة.</li>
              <li>يتم توليد رابط Google Meet تلقائياً وإدراجه في تفاصيل الموعد.</li>
            </ul>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              onClick={fetchStatus}
              disabled={actionLoading}
              className="px-3.5 py-2 rounded-xl border border-outline-variant/30 text-xs font-medium text-on-surface hover:bg-surface-container-high transition-all flex items-center gap-1.5"
            >
              <RefreshCw className="w-3.5 h-3.5" /> تحديث الحالة
            </button>
            <button
              onClick={handleDisconnect}
              disabled={actionLoading}
              className="px-3.5 py-2 rounded-xl bg-error/10 hover:bg-error/20 border border-error/30 text-xs font-bold text-error transition-all flex items-center gap-1.5"
            >
              <Unlink className="w-3.5 h-3.5" /> إلغاء الربط
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-5">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
            <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-primary/10 flex items-center justify-center text-primary">
                <Calendar className="w-4 h-4" />
              </div>
              <h5 className="text-xs font-bold text-on-surface">منع التعارض المزدوج</h5>
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                أي موعد شخصي أو عائلي في تقويم Google يحجب تلقائياً الفترة المقابلة من صفحتك.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-emerald-500/10 flex items-center justify-center text-emerald-500">
                <Video className="w-4 h-4" />
              </div>
              <h5 className="text-xs font-bold text-on-surface">روابط Google Meet</h5>
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                توليد رابط فيديو رسمي في كل حجز مؤكد ومشاركته تلقائياً مع العميل دون تدخل يدوي.
              </p>
            </div>

            <div className="p-3.5 rounded-xl bg-surface-container-high border border-outline-variant/20 space-y-1.5">
              <div className="w-7 h-7 rounded-lg bg-blue-500/10 flex items-center justify-center text-blue-500">
                <ShieldCheck className="w-4 h-4" />
              </div>
              <h5 className="text-xs font-bold text-on-surface">صلاحيات آمنة ومعتمدة</h5>
              <p className="text-[11px] text-on-surface-variant leading-relaxed">
                صلاحيات محدودة لقراءة أوقات الانشغال فقط وإنشاء مواعيد الاستشارات المعتمدة.
              </p>
            </div>
          </div>

          <div className="pt-2 flex justify-start">
            <button
              onClick={handleConnect}
              disabled={actionLoading}
              className="px-5 py-3 rounded-xl bg-primary text-on-primary text-xs sm:text-sm font-bold shadow-md hover:bg-primary/90 transition-all flex items-center gap-2"
            >
              {actionLoading ? <RefreshCw className="w-4 h-4 animate-spin" /> : <ExternalLink className="w-4 h-4" />}
              <span>ربط حساب Google Calendar الآن</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
