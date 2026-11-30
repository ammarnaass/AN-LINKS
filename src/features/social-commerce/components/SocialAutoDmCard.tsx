"use client";

import React, { useEffect, useState } from "react";
import { MessageSquareCode, Plus, Trash2, Loader2 } from "lucide-react";
import { AutoDmRuleDTO, SocialPlatform } from "../types/social-autodm.types";

export function SocialAutoDmCard() {
  const [rules, setRules] = useState<AutoDmRuleDTO[]>([]);
  const [platform, setPlatform] = useState<SocialPlatform>("INSTAGRAM");
  const [triggerKeyword, setTriggerKeyword] = useState("");
  const [replyMessage, setReplyMessage] = useState("أهلاً بك! تفضل الرابط المطلوب مباشرة: {url}");
  const [customUrl, setCustomUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/settings/social-autodm/rules")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (!active) return;
        if (r.ok && d?.success) {
          setRules(d.rules || []);
        } else {
          setError(d?.error || "تعذر تحميل قواعد الرد التلقائي");
        }
      })
      .catch(() => {
        if (active) setError("تعذر الاتصال بالخادم أثناء تحميل القواعد");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/settings/social-autodm/rules", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          platform,
          triggerKeyword,
          replyMessage,
          targetType: customUrl.trim() ? "CUSTOM_URL" : "BIO",
          customUrl: customUrl.trim() || undefined,
        }),
      });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success) {
        setError(d?.error || "تعذر إضافة القاعدة");
        return;
      }
      setRules((prev) => [d.rule, ...prev]);
      setTriggerKeyword("");
      setCustomUrl("");
    } catch {
      setError("تعذر الاتصال بالخادم أثناء إضافة القاعدة");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (deletingId === id) return;
    if (!window.confirm("هل تريد حذف قاعدة الرد التلقائي هذه؟")) return;
    setError(null);
    setDeletingId(id);
    try {
      const res = await fetch(`/api/settings/social-autodm/rules?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) {
        const d = await res.json().catch(() => null);
        setError(d?.error || "تعذر حذف القاعدة");
        return;
      }
      setRules((prev) => prev.filter((r) => r.id !== id));
    } catch {
      setError("تعذر الاتصال بالخادم أثناء حذف القاعدة");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="bg-surface-container-low rounded-2xl p-6 lg:p-8 space-y-5 shadow-xl border border-outline-variant/30">
      <div className="flex items-center gap-3 border-b border-outline-variant/20 pb-4">
        <div className="p-2.5 rounded-xl bg-amber-500/15 text-amber-400">
          <MessageSquareCode className="w-5 h-5" />
        </div>
        <div>
          <h3 className="text-base font-bold text-on-surface">الرد التلقائي على التعليقات (Social Auto-DM)</h3>
          <p className="text-xs text-on-surface-variant">أرسل رابط البايو أو المنتج تلقائياً في رسائل إنستغرام وتيك توك عند تعليق المتابع بكلمة مفتاحية</p>
        </div>
      </div>

      {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

      <form onSubmit={handleAdd} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
        <select
          value={platform}
          onChange={(e) => setPlatform(e.target.value as SocialPlatform)}
          className="sm:col-span-3 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        >
          <option value="INSTAGRAM">Instagram</option>
          <option value="TIKTOK">TikTok</option>
          <option value="X">X (Twitter)</option>
        </select>
        <input
          type="text"
          required
          value={triggerKeyword}
          onChange={(e) => setTriggerKeyword(e.target.value)}
          placeholder="الكلمة المفتاحية (مثال: رابط أو دورة)"
          className="sm:col-span-4 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <input
          type="url"
          value={customUrl}
          onChange={(e) => setCustomUrl(e.target.value)}
          placeholder="رابط وجهة مخصص (اختياري)..."
          dir="ltr"
          className="sm:col-span-5 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <input
          type="text"
          required
          value={replyMessage}
          onChange={(e) => setReplyMessage(e.target.value)}
          placeholder="نص الرسالة المرسلة (استخدم {url} لإدراج الرابط)"
          className="sm:col-span-9 px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-on-surface"
        />
        <button type="submit" disabled={saving} className="sm:col-span-3 px-4 py-2 rounded-xl bg-primary text-on-primary font-bold flex items-center justify-center gap-1.5 cursor-pointer">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
          <span>إضافة قاعدة</span>
        </button>
      </form>

      <div className="space-y-2">
        {loading ? (
          <div className="py-4 text-center text-xs text-on-surface-variant">جارٍ تحميل القواعد...</div>
        ) : rules.length === 0 ? (
          <div className="py-4 text-center text-xs text-on-surface-variant">لا توجد قواعد رد تلقائي مضافة بعد.</div>
        ) : null}
        {rules.map((r) => (
          <div key={r.id} className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 flex items-center justify-between gap-3 text-xs">
            <div className="space-y-0.5 min-w-0">
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-primary/15 text-primary font-mono text-[10px] font-bold">{r.platform}</span>
                <span className="font-bold text-on-surface">كلمة: &quot;{r.triggerKeyword}&quot;</span>
                <span className="text-[11px] text-on-surface-variant">({r.triggerCount} رد)</span>
              </div>
              <p className="text-[11px] text-on-surface-variant truncate">{r.replyMessage}</p>
            </div>
            <button type="button" onClick={() => handleDelete(r.id)} className="p-1.5 rounded-lg text-on-surface-variant hover:text-error cursor-pointer">
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}
