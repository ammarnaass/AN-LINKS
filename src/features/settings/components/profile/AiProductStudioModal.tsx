"use client";

import React, { useState } from "react";
import { Sparkles, X, Loader2, BookOpen, CheckCircle2 } from "lucide-react";
import { ProductBlueprintDTO } from "@/features/ai/types/ai-product-copilot.types";

interface AiProductStudioModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPublished: (product: { id: string; title: string; price: number; currency: string; fileUrl?: string }) => void;
}

export function AiProductStudioModal({ isOpen, onClose, onPublished }: AiProductStudioModalProps) {
  const [topic, setTopic] = useState("");
  const [targetAudience, setTargetAudience] = useState("");
  const [customPrice, setCustomPrice] = useState("");
  const [blueprint, setBlueprint] = useState<ProductBlueprintDTO | null>(null);
  const [loading, setLoading] = useState(false);
  const [publishing, setPublishing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/products/ai-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topic, targetAudience }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "تعذر توليد المخطط");
        return;
      }
      setBlueprint(data.blueprint);
      setCustomPrice(String(data.blueprint.suggestedPrice || 149));
    } catch {
      setError("حدث خطأ في الاتصال بالخادم");
    } finally {
      setLoading(false);
    }
  };

  const handlePublish = async () => {
    if (!blueprint) return;
    setPublishing(true);
    setError(null);
    try {
      const res = await fetch("/api/products/ai-generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "publish",
          blueprint,
          customPrice: Number(customPrice) || blueprint.suggestedPrice,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || "تعذر نشر المنتج");
        return;
      }
      onPublished({
        id: data.product.productId,
        title: data.product.title,
        price: data.product.price,
        currency: data.product.currency,
        fileUrl: data.product.fileUrl,
      });
      setBlueprint(null);
      setTopic("");
      onClose();
    } catch {
      setError("تعذر الاتصال بالخادم عند النشر");
    } finally {
      setPublishing(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" dir="rtl">
      <div className="w-full max-w-2xl rounded-3xl bg-surface-container border border-outline-variant/30 p-6 shadow-2xl space-y-5 max-h-[90vh] overflow-y-auto relative">
        <button type="button" onClick={onClose} className="absolute top-4 left-4 p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface">
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-primary/15 text-primary flex items-center justify-center">
            <Sparkles className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-black text-on-surface">استوديو المنتجات الذكي (AI Product Co-Pilot)</h3>
            <p className="text-xs text-on-surface-variant">أدخل فكرة الكتاب أو الدليل الرقمي ليجهزه الذكاء الاصطناعي وينشره بنقرة</p>
          </div>
        </div>

        {error && <div className="p-3 rounded-xl bg-error/10 text-error text-xs font-semibold">{error}</div>}

        <form onSubmit={handleGenerate} className="space-y-3 text-xs">
          <input
            type="text"
            required
            value={topic}
            onChange={(e) => setTopic(e.target.value)}
            placeholder="موضوع الدليل أو الكتاب (مثال: دليل التسويق العقاري بالمحتوى 2026)"
            className="w-full px-3.5 py-2.5 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
          />
          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={targetAudience}
              onChange={(e) => setTargetAudience(e.target.value)}
              placeholder="الجمهور المستهدف (اختياري)..."
              className="flex-1 px-3.5 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
            />
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 rounded-xl bg-primary text-on-primary font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Sparkles className="w-4 h-4" />}
              <span>توليد المحتوى</span>
            </button>
          </div>
        </form>

        {blueprint && (
          <div className="p-4 rounded-2xl bg-surface-container-low border border-primary/30 space-y-4 text-xs">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h4 className="text-sm font-black text-on-surface">{blueprint.title}</h4>
                <p className="text-on-surface-variant mt-0.5">{blueprint.subtitle}</p>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="text-on-surface-variant">السعر (SAR):</span>
                <input
                  type="number"
                  min={1}
                  value={customPrice}
                  onChange={(e) => setCustomPrice(e.target.value)}
                  className="w-20 px-2 py-1 rounded-lg bg-surface-container border border-outline-variant/40 font-mono text-on-surface"
                />
              </div>
            </div>

            <div className="space-y-2">
              {blueprint.chapters.map((ch) => (
                <div key={ch.chapterNumber} className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 space-y-1">
                  <div className="font-bold text-on-surface flex items-center gap-1.5">
                    <BookOpen className="w-3.5 h-3.5 text-primary" />
                    <span>الفصل {ch.chapterNumber}: {ch.title}</span>
                  </div>
                  <p className="text-[11px] text-on-surface-variant">{ch.summary}</p>
                </div>
              ))}
            </div>

            <button
              type="button"
              disabled={publishing}
              onClick={handlePublish}
              className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
            >
              {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
              <span>نشر المنتج وإتاحة الدليل الرقمي فوراً في متجري</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
