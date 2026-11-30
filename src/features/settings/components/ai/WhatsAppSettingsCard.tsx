"use client";

import React, { useEffect, useState } from "react";
import { MessageCircle, Loader2, CheckCircle2, AlertCircle } from "lucide-react";

export function WhatsAppSettingsCard() {
  const [enabled, setEnabled] = useState(false);
  const [configured, setConfigured] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    fetch("/api/settings/whatsapp")
      .then(async (r) => {
        const data = await r.json().catch(() => null);
        if (r.ok && data?.success) {
          setEnabled(Boolean(data.whatsappAlertsEnabled));
          setConfigured(Boolean(data.configured));
        } else {
          setStatusMessage({ type: "error", text: data?.error || "تعذر تحميل إعدادات تنبيهات واتساب" });
        }
      })
      .catch(() => setStatusMessage({ type: "error", text: "تعذر الاتصال بالخادم أثناء تحميل إعدادات واتساب" }))
      .finally(() => setLoading(false));
  }, []);

  async function handleToggle(nextValue: boolean) {
    setSaving(true);
    setStatusMessage(null);
    try {
      const res = await fetch("/api/settings/whatsapp", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ whatsappAlertsEnabled: nextValue }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setEnabled(Boolean(data.whatsappAlertsEnabled));
        setStatusMessage({
          type: "success",
          text: data.whatsappAlertsEnabled
            ? "تم تفعيل إشعارات WhatsApp Cloud لتأكيد الحجوزات والمبيعات"
            : "تم إيقاف إشعارات واتساب التلقائية",
        });
      } else {
        setStatusMessage({ type: "error", text: data?.error || "تعذر حفظ إعدادات واتساب" });
      }
    } catch {
      setStatusMessage({ type: "error", text: "تعذر الاتصال بالخادم أثناء حفظ إعدادات واتساب" });
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-4" dir="rtl">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center shrink-0">
            <MessageCircle className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-on-surface">تنبيهات WhatsApp Business Cloud</h3>
            <p className="text-xs text-on-surface-variant mt-0.5 leading-relaxed">
              أرسل تأكيدات الحجوزات وروابط تسليم المنتجات الرقمية للعملاء في السعودية والخليج عبر واتساب تلقائياً.
            </p>
          </div>
        </div>

        {loading ? (
          <Loader2 className="w-5 h-5 animate-spin text-on-surface-variant" />
        ) : (
          <button
            type="button"
            role="switch"
            aria-checked={enabled}
            disabled={saving}
            onClick={() => void handleToggle(!enabled)}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition cursor-pointer shrink-0 ${
              enabled
                ? "bg-emerald-500/20 text-emerald-300 border border-emerald-500/40"
                : "bg-surface text-on-surface border border-outline-variant/50 hover:border-primary"
            }`}
          >
            {saving ? "جاري الحفظ..." : enabled ? "مفعّل ✓" : "تفعيل"}
          </button>
        )}
      </div>

      <div className="text-[11px] text-on-surface-variant flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-outline-variant/20">
        <span>
          حالة بوابة Meta Graph API v21:{" "}
          <strong className={configured ? "text-emerald-400" : "text-amber-400"}>
            {configured ? "مهيأة في الخادم" : "تعمل في الوضع الآمن (بانتظار مفاتيح Meta في البيئة)"}
          </strong>
        </span>
        {statusMessage && (
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              statusMessage.type === "success" ? "text-emerald-400" : "text-error"
            }`}
          >
            {statusMessage.type === "success" ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertCircle className="w-3.5 h-3.5" />
            )}{" "}
            {statusMessage.text}
          </span>
        )}
      </div>
    </div>
  );
}
