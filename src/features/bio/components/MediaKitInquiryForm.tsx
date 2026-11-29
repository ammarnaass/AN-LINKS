"use client";

import React, { useState } from "react";
import { Briefcase, Send, CheckCircle2 } from "lucide-react";

interface MediaKitInquiryFormProps {
  username: string;
  accentColor: string;
}

export function MediaKitInquiryForm({ username, accentColor }: MediaKitInquiryFormProps) {
  const [brandName, setBrandName] = useState("");
  const [email, setEmail] = useState("");
  const [budget, setBudget] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [doneMessage, setDoneMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    setDoneMessage(null);
    try {
      const res = await fetch(`/api/bio/${encodeURIComponent(username)}/sponsor-inquiry`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ brandName, email, budget, message }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        setError(json.error || "تعذر إرسال الطلب");
        return;
      }
      setDoneMessage(json.message);
      setBrandName("");
      setEmail("");
      setBudget("");
      setMessage("");
    } catch {
      setError("حدث خطأ في الاتصال");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-4"
    >
      <div className="flex items-center gap-2.5">
        <Briefcase className="w-5 h-5" style={{ color: accentColor }} />
        <h2 className="text-base font-bold text-on-surface">طلب رعاية إعلانية أو تعاون تجاري</h2>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <input
          type="text"
          required
          placeholder="اسم الشركة / العلامة التجارية"
          value={brandName}
          onChange={(e) => setBrandName(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
        />
        <input
          type="email"
          required
          dir="ltr"
          placeholder="partnerships@brand.com"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface text-right"
        />
        <input
          type="text"
          placeholder="الميزانية التقديرية (مثلاً 5,000 SAR)"
          value={budget}
          onChange={(e) => setBudget(e.target.value)}
          className="px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
        />
      </div>

      <textarea
        rows={3}
        required
        placeholder="اكتب تفاصيل الحملة الإعلانية المطلوبة..."
        value={message}
        onChange={(e) => setMessage(e.target.value)}
        className="w-full px-3 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-xs text-on-surface"
      />

      {error && <p className="text-xs text-error font-medium">{error}</p>}
      {doneMessage && (
        <p className="text-xs text-emerald-400 font-bold flex items-center gap-1.5">
          <CheckCircle2 className="w-4 h-4" />
          <span>{doneMessage}</span>
        </p>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="px-5 py-2.5 rounded-xl text-xs font-bold text-slate-950 flex items-center gap-2 hover:brightness-110 disabled:opacity-50 transition cursor-pointer"
        style={{ backgroundColor: accentColor }}
      >
        <Send className="w-3.5 h-3.5" />
        <span>{submitting ? "جاري الإرسال..." : "إرسال عرض التعاون"}</span>
      </button>
    </form>
  );
}
