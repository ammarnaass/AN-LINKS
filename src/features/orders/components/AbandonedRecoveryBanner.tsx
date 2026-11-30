"use client";

import React, { useEffect, useState } from "react";
import { RotateCcw, Send, Loader2, CheckCircle2 } from "lucide-react";

export function AbandonedRecoveryBanner() {
  const [eligibleCount, setEligibleCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/orders/recovery")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!active) return;
        if (!r.ok || !d?.success) {
          setErrorMsg(d?.error || "تعذر فحص السلات المتروكة");
          return;
        }
        setEligibleCount(Number(d.recoverableCount) || 0);
      })
      .catch(() => {
        if (active) setErrorMsg("تعذر الاتصال بالخادم لفحص السلات المتروكة");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleRunRecovery() {
    setSending(true);
    setMessage(null);
    setErrorMsg(null);
    try {
      const res = await fetch("/api/orders/recovery", { method: "POST" });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success) {
        const sent = Number(d.sentCount) || 0;
        if (sent === 0) {
          setErrorMsg("لم يتم إرسال أي تذكيرات صالحة حالياً؛ يرجى مراجعة بيانات المشترين.");
        } else {
          setMessage(`تم إرسال ${sent} تذكير استعادة عبر البريد/واتساب بنجاح`);
          setEligibleCount(0);
        }
      } else {
        setErrorMsg(d?.error || "تعذر إرسال تذكيرات السلة المتروكة");
      }
    } catch {
      setErrorMsg("خطأ في الاتصال بالخادم أثناء إرسال التذكير");
    } finally {
      setSending(false);
    }
  }

  if (loading || (eligibleCount === 0 && !message && !errorMsg)) return null;

  return (
    <div className="p-4 rounded-2xl bg-amber-500/10 border border-amber-500/30 flex flex-wrap items-center justify-between gap-3">
      <div className="flex items-center gap-2.5 text-xs">
        <RotateCcw className="w-4 h-4 text-amber-400 shrink-0" />
        {errorMsg ? (
          <span className="text-error font-bold">{errorMsg}</span>
        ) : message ? (
          <span className="text-emerald-400 font-bold flex items-center gap-1">
            <CheckCircle2 className="w-3.5 h-3.5" /> {message}
          </span>
        ) : (
          <span className="text-on-surface font-semibold">
            يوجد <strong>{eligibleCount}</strong> طلب معلق (سلة متروكة) لم يكتمل دفعها منذ أكثر من 30 دقيقة.
          </span>
        )}
      </div>
      {eligibleCount > 0 && (
        <button
          type="button"
          disabled={sending}
          onClick={() => void handleRunRecovery()}
          className="px-4 py-1.5 rounded-xl bg-amber-500 text-slate-950 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
        >
          {sending ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Send className="w-3.5 h-3.5" />}
          <span>إرسال تذكير استعادة</span>
        </button>
      )}
    </div>
  );
}
