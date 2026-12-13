"use client";

import React from "react";
import { Loader2, BookOpen, CheckCircle2 } from "lucide-react";
import type { ProductBlueprintDTO } from "@/features/ai";

interface AiBlueprintPreviewCardProps {
  blueprint: ProductBlueprintDTO;
  customPrice: string;
  onChangePrice: (price: string) => void;
  publishing: boolean;
  onPublish: () => void;
  t: (key: string, params?: Record<string, string | number>) => string;
}

export function AiBlueprintPreviewCard({
  blueprint,
  customPrice,
  onChangePrice,
  publishing,
  onPublish,
  t,
}: AiBlueprintPreviewCardProps) {
  return (
    <div className="p-4 rounded-2xl bg-surface-container-low border border-primary/30 space-y-4 text-xs">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h4 className="text-sm font-black text-on-surface">{blueprint.title}</h4>
          <p className="text-on-surface-variant mt-0.5">{blueprint.subtitle}</p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-on-surface-variant">{t("settings.aiStudioPriceLabel")}</span>
          <input
            type="number"
            min={1}
            value={customPrice}
            onChange={(e) => onChangePrice(e.target.value)}
            className="w-20 px-2 py-1 rounded-lg bg-surface-container border border-outline-variant/40 font-mono text-on-surface"
          />
        </div>
      </div>

      <div className="space-y-2">
        {blueprint.chapters.map((ch) => (
          <div key={ch.chapterNumber} className="p-3 rounded-xl bg-surface-container border border-outline-variant/20 space-y-1">
            <div className="font-bold text-on-surface flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5 text-primary" />
              <span>{t("settings.aiStudioChapterLabel", { num: ch.chapterNumber, title: ch.title })}</span>
            </div>
            <p className="text-[11px] text-on-surface-variant">{ch.summary}</p>
          </div>
        ))}
      </div>

      <button
        type="button"
        disabled={publishing}
        onClick={onPublish}
        className="w-full py-2.5 rounded-xl bg-emerald-500 text-slate-950 font-black flex items-center justify-center gap-1.5 hover:brightness-110 cursor-pointer"
      >
        {publishing ? <Loader2 className="w-4 h-4 animate-spin" /> : <CheckCircle2 className="w-4 h-4" />}
        <span>{t("settings.aiStudioPublishBtn")}</span>
      </button>
    </div>
  );
}
