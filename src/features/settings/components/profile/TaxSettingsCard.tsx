"use client";

import React, { useEffect, useState } from "react";
import { Receipt, CheckCircle2, Loader2 } from "lucide-react";

export function TaxSettingsCard() {
  const [vatNumber, setVatNumber] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [err, setErr] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/tax")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (r.ok && d?.success) {
          setVatNumber(d.vatNumber || "");
        } else {
          setErr(d?.error || "تعذر تحميل إعدادات الفوترة الضريبية");
        }
      })
      .catch(() => setErr("تعذر الاتصال بالخادم أثناء تحميل الإعدادات الضريبية"))
      .finally(() => setLoading(false));
  }, []);

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg(null);
    setErr(null);
    try {
      const res = await fetch("/api/settings/tax", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ vatNumber }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success) {
        setErr(d?.error || "فشل حفظ الرقم الضريبي");
        return;
      }
      setMsg("تم حفظ إعدادات الفوترة الضريبية (ZATCA) بنجاح");
    } catch {
      setErr("تعذر الاتصال بالخادم أثناء حفظ الرقم الضريبي");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="rounded-3xl bg-surface-container-low border border-white/10 p-6 space-y-4" dir="rtl">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-emerald-500/15 text-emerald-400 flex items-center justify-center">
          <Receipt className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-on-surface">الفوترة الضريبية لمتجرك (ZATCA Phase 1 QR)</h3>
          <p className="text-xs text-on-surface-variant">أدخل رقمك الضريبي (15 رقماً) لإصدار رمز QR ضريبي تلقائياً لفواتير طلباتك بالريال السعودي.</p>
        </div>
      </div>

      {loading ? (
        <Loader2 className="w-4 h-4 animate-spin text-on-surface-variant" />
      ) : (
        <form onSubmit={handleSave} className="flex flex-col sm:flex-row gap-2.5 text-xs">
          <input
            type="text"
            dir="ltr"
            maxLength={15}
            value={vatNumber}
            onChange={(e) => setVatNumber(e.target.value)}
            placeholder="مثال: 310123456700003 (اختياري)"
            className="flex-1 px-3 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-on-surface font-mono"
          />
          <button
            type="submit"
            disabled={saving}
            className="px-4 py-2 rounded-xl bg-primary text-on-primary font-bold cursor-pointer"
          >
            {saving ? "جارٍ الحفظ..." : "حفظ الرقم الضريبي"}
          </button>
        </form>
      )}
      {err && <p className="text-xs text-error font-medium">{err}</p>}
      {msg && (
        <p className="text-xs text-emerald-400 font-medium flex items-center gap-1">
          <CheckCircle2 className="w-3.5 h-3.5" /> {msg}
        </p>
      )}
    </div>
  );
}
