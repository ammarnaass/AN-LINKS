"use client";

import React, { useState, useEffect } from "react";
import { Split, TrendingUp } from "lucide-react";
import { LinkData } from "../types/links.types";

interface LinkAbTestingPanelProps {
  link: LinkData;
  onUpdate: (updated: LinkData) => void;
}

export function LinkAbTestingPanel({ link, onUpdate }: LinkAbTestingPanelProps) {
  const isEnabled = Boolean(link.abTestEnabled);
  const clicksA = Math.max(0, link.abClicksA ?? 0);
  const clicksB = Math.max(0, link.abClicksB ?? 0);
  const totalClicks = clicksA + clicksB;
  const pctA = totalClicks > 0 ? Math.round((clicksA / totalClicks) * 100) : 0;
  const pctB = totalClicks > 0 ? Math.round((clicksB / totalClicks) * 100) : 0;
  const winningVariant = clicksA === clicksB ? null : clicksA > clicksB ? "A" : "B";
  const liftPct =
    clicksA > clicksB && clicksB > 0
      ? Math.round(((clicksA - clicksB) / clicksB) * 100)
      : clicksB > clicksA && clicksA > 0
        ? Math.round(((clicksB - clicksA) / clicksA) * 100)
        : 0;

  const [variantTitleDraft, setVariantTitleDraft] = useState(link.abVariantTitle || "");
  const [variantUrlDraft, setVariantUrlDraft] = useState(link.abVariantUrl || "");
  const [urlError, setUrlError] = useState<string | null>(null);

  useEffect(() => {
    setVariantTitleDraft(link.abVariantTitle || "");
    setVariantUrlDraft(link.abVariantUrl || "");
    setUrlError(null);
  }, [link.abVariantTitle, link.abVariantUrl]);

  return (
    <div className="mt-3 pt-3 border-t border-outline-variant/25 space-y-3 text-xs">
      <div className="flex items-center justify-between">
        <label className="font-semibold text-on-surface flex items-center gap-1.5 cursor-pointer">
          <input
            type="checkbox"
            checked={isEnabled}
            onChange={(e) =>
              onUpdate({
                ...link,
                abTestEnabled: e.target.checked,
              })
            }
            className="rounded border-outline-variant text-primary focus:ring-primary w-4 h-4"
          />
          <Split className="w-3.5 h-3.5 text-primary" />
          <span>تفعيل اختبار التقسيم (A/B Testing 50/50)</span>
        </label>

        {isEnabled && totalClicks > 0 && (
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20 flex items-center gap-1">
            <TrendingUp className="w-3 h-3" />
            {winningVariant
              ? `النسخة الفائزة: (${winningVariant}) بزيادة ${liftPct}%`
              : "النتائج متساوية حالياً"}
          </span>
        )}
      </div>

      {isEnabled && (
        <div className="p-3 rounded-xl bg-surface-container-lowest/80 border border-outline-variant/30 space-y-3 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="space-y-1">
              <label className="font-medium text-on-surface-variant text-[11px]">
                عنوان النسخة البديلة (Variant B)
              </label>
              <input
                type="text"
                placeholder="مثال: خصم 30% لفترة محدودة"
                value={variantTitleDraft}
                onChange={(e) => setVariantTitleDraft(e.target.value)}
                onBlur={() => {
                  const trimmed = variantTitleDraft.trim() || null;
                  if (trimmed !== (link.abVariantTitle || null)) {
                    onUpdate({ ...link, abVariantTitle: trimmed });
                  }
                }}
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container border border-outline-variant/40 text-on-surface text-xs"
              />
            </div>

            <div className="space-y-1">
              <label className="font-medium text-on-surface-variant text-[11px]">
                رابط الوجهة البديلة (Variant B URL)
              </label>
              <input
                type="url"
                placeholder="https://example.com/promo-b"
                value={variantUrlDraft}
                onChange={(e) => {
                  setVariantUrlDraft(e.target.value);
                  setUrlError(null);
                }}
                onBlur={() => {
                  const trimmed = variantUrlDraft.trim();
                  if (!trimmed) {
                    if (link.abVariantUrl) onUpdate({ ...link, abVariantUrl: null });
                    return;
                  }
                  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) {
                    setUrlError("رابط غير مسموح به أمنياً");
                    return;
                  }
                  const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
                  try {
                    new URL(normalized);
                    if (normalized !== (link.abVariantUrl || null)) {
                      onUpdate({ ...link, abVariantUrl: normalized });
                    }
                  } catch {
                    setUrlError("صيغة الرابط غير صالحة");
                  }
                }}
                dir="ltr"
                className="w-full px-2.5 py-1.5 rounded-lg bg-surface-container border border-outline-variant/40 text-on-surface text-xs"
              />
              {urlError && <p className="text-[10px] text-error font-semibold">{urlError}</p>}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 pt-2 border-t border-outline-variant/20">
            <div className="p-2 rounded-lg bg-surface-container-low border border-outline-variant/20 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-medium text-on-surface-variant block">النسخة الأساسية (A)</span>
                <span className="text-sm font-bold font-mono text-on-surface">{clicksA} نقرة</span>
              </div>
              <span className="text-xs font-mono font-bold text-on-surface-variant">{pctA}%</span>
            </div>

            <div className="p-2 rounded-lg bg-surface-container-low border border-outline-variant/20 flex items-center justify-between">
              <div>
                <span className="text-[10px] font-medium text-on-surface-variant block">النسخة البديلة (B)</span>
                <span className="text-sm font-bold font-mono text-primary">{clicksB} نقرة</span>
              </div>
              <span className="text-xs font-mono font-bold text-primary">{pctB}%</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
