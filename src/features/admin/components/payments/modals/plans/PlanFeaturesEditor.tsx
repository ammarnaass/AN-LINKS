"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { LocalizedFeaturesJson } from "@/shared/types/subscription.types";

export interface PlanFeaturesEditorProps {
  features: LocalizedFeaturesJson;
  onChange: (next: LocalizedFeaturesJson) => void;
}

export function PlanFeaturesEditor({ features, onChange }: PlanFeaturesEditorProps) {
  const { locale } = useTranslation();
  const isAr = locale === "ar";

  const parseLines = (text: string) =>
    text.split("\n").map((line) => line.trim()).filter(Boolean);

  return (
    <div className="pt-2 border-t border-outline-variant/20 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="text-xs font-bold text-on-surface">
          {isAr ? "المميزات التسويقية المعروضة (سطر لكل ميزة)" : "Marketing Feature Bullets (one per line)"}
        </h4>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
            {isAr ? "المميزات بالعربية" : "Features (Arabic)"}
          </label>
          <textarea
            rows={3}
            value={(features.ar || []).join("\n")}
            onChange={(e) => onChange({ ...features, ar: parseLines(e.target.value) })}
            placeholder={"تجربة بدون شعار AN LINKS\nتخصيص كامل للألوان والخطوط"}
            className="w-full px-3 py-2 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none focus:ring-1 focus:ring-primary resize-y"
          />
        </div>
        <div>
          <label className="block text-[11px] font-semibold text-on-surface-variant mb-1">
            {isAr ? "المميزات بالإنجليزية" : "Features (English)"}
          </label>
          <textarea
            rows={3}
            dir="ltr"
            value={(features.en || []).join("\n")}
            onChange={(e) => onChange({ ...features, en: parseLines(e.target.value) })}
            placeholder={"Remove AN LINKS branding\nFull theme and custom font styling"}
            className="w-full px-3 py-2 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none focus:ring-1 focus:ring-primary resize-y"
          />
        </div>
      </div>
    </div>
  );
}

export default PlanFeaturesEditor;
