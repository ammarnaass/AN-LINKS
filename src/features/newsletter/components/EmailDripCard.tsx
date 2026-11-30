"use client";

import React, { useEffect, useState } from "react";
import { MailCheck, Plus, Trash2, Loader2, Clock } from "lucide-react";

interface DripStepItem {
  id: string;
  delayDays: number;
  subject: string;
  body: string;
}

export function EmailDripCard() {
  const [steps, setSteps] = useState<DripStepItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [delayDays, setDelayDays] = useState("3");
  const [subject, setSubject] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/settings/newsletter/drip")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (r.ok && d?.success) {
          setSteps(d.steps || []);
        } else {
          setError(d?.error || "تعذر تحميل خطوات التسلسل البريدي");
        }
      })
      .catch(() => setError("تعذر الاتصال بالخادم أثناء تحميل التسلسل"))
      .finally(() => setLoading(false));
  }, []);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/newsletter/drip", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ delayDays: Number(delayDays), subject, body }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success) {
        setError(d?.error || "تعذر حفظ الخطوة");
        return;
      }
      setSteps((prev) => [...prev, d.step].sort((a, b) => a.delayDays - b.delayDays));
      setSubject("");
      setBody("");
    } catch {
      setError("تعذر الاتصال بالخادم أثناء حفظ الخطوة");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("هل تريد حذف هذه الخطوة البريدية؟")) return;
    setError(null);
    try {
      const res = await fetch(`/api/settings/newsletter/drip?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        setError(d?.error || "تعذر حذف الخطوة");
        return;
      }
      setSteps((prev) => prev.filter((s) => s.id !== id));
    } catch {
      setError("تعذر الاتصال بالخادم أثناء حذف الخطوة");
    }
  }

  return (
    <div className="rounded-3xl bg-surface-container-low border border-outline-variant/30 p-6 space-y-5" dir="rtl">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
          <MailCheck className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-on-surface">التسلسل البريدي المؤتمت (Email Drip Sequences)</h3>
          <p className="text-xs text-on-surface-variant">
            جدول رسائل متابعة تُرسل تلقائياً للمشتركين الجدد بعد عدد محدد من الأيام.
          </p>
        </div>
      </div>

      <form onSubmit={handleAdd} className="space-y-3 text-xs">
        <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
          <div className="flex items-center gap-2 bg-surface-container-lowest border border-outline-variant/40 rounded-xl px-3 py-2">
            <Clock className="w-3.5 h-3.5 text-primary shrink-0" />
            <span>بعد</span>
            <input
              type="number"
              min={1}
              max={365}
              value={delayDays}
              onChange={(e) => setDelayDays(e.target.value)}
              className="w-12 bg-transparent font-bold text-center focus:outline-none"
            />
            <span>يوم</span>
          </div>
          <input
            type="text"
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="عنوان الرسالة (مثال: عرض خاص بعد 3 أيام)"
            className="sm:col-span-3 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40"
          />
        </div>
        <textarea
          required
          rows={2}
          value={body}
          onChange={(e) => setBody(e.target.value)}
          placeholder="محتوى رسالة المتابعة..."
          className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40"
        />
        <button
          type="submit"
          disabled={saving}
          className="px-4 py-2 rounded-xl bg-primary text-on-primary font-bold inline-flex items-center gap-1.5 cursor-pointer"
        >
          {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
          <span>إضافة خطوة للتسلسل</span>
        </button>
      </form>

      {error && <p className="text-xs text-error font-medium">{error}</p>}

      {loading ? (
        <div className="text-xs text-on-surface-variant flex items-center gap-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> جارٍ التحميل...
        </div>
      ) : steps.length === 0 ? (
        <p className="text-xs text-on-surface-variant">لم تقم بإنشاء أي رسائل تسلسل مؤتمتة بعد.</p>
      ) : (
        <div className="space-y-2">
          {steps.map((s) => (
            <div key={s.id} className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container-lowest/70 border border-outline-variant/20 text-xs">
              <div className="space-y-0.5 min-w-0">
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary font-bold">اليوم +{s.delayDays}</span>
                  <span className="font-bold text-on-surface truncate">{s.subject}</span>
                </div>
                <p className="text-[11px] text-on-surface-variant line-clamp-1">{s.body}</p>
              </div>
              <button type="button" onClick={() => handleDelete(s.id)} className="p-1.5 rounded-lg text-on-surface-variant hover:text-error">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
