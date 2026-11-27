"use client";

import React from "react";
import { LayoutGrid, List } from "lucide-react";

interface LayoutModePickerProps {
  layoutMode: string;
  onLayoutModeChange: (mode: "LIST" | "BENTO_2D") => void;
}

export function LayoutModePicker({ layoutMode = "LIST", onLayoutModeChange }: LayoutModePickerProps) {
  const active = layoutMode === "BENTO_2D" ? "BENTO_2D" : "LIST";

  return (
    <section className="bg-surface-container-low rounded-2xl p-6 shadow-xl border border-outline-variant/30 space-y-4">
      <div className="flex items-center gap-3 pb-3 border-b border-surface-container-highest/60">
        <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <LayoutGrid className="w-4 h-4" />
        </span>
        <div>
          <h3 className="font-bold text-on-surface text-base">تخطيط عرض الروابط (Layout Mode)</h3>
          <p className="text-xs text-on-surface-variant">
            اختر بين القائمة العمودية الكلاسيكية أو شبكة Bento ثنائية الأبعاد (1×1 / 2×1 / 2×2)
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onLayoutModeChange("LIST")}
          className={`p-3.5 rounded-xl border text-right transition flex items-start gap-2.5 cursor-pointer ${
            active === "LIST"
              ? "bg-surface-container-high border-primary ring-2 ring-primary/40 shadow"
              : "bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <List className="w-4 h-4 mt-0.5 text-primary shrink-0" />
          <div>
            <div className="font-bold text-xs text-on-surface">قائمة كلاسيكية (List)</div>
            <div className="text-[11px] text-on-surface-variant mt-0.5">أزرار متراصة بعرض كامل</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onLayoutModeChange("BENTO_2D")}
          className={`p-3.5 rounded-xl border text-right transition flex items-start gap-2.5 cursor-pointer ${
            active === "BENTO_2D"
              ? "bg-surface-container-high border-primary ring-2 ring-primary/40 shadow"
              : "bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <LayoutGrid className="w-4 h-4 mt-0.5 text-primary shrink-0" />
          <div>
            <div className="font-bold text-xs text-on-surface">شبكة بينتو 2D (Bento Grid)</div>
            <div className="text-[11px] text-on-surface-variant mt-0.5">بطاقات ذكية متعددة الأعمدة والأحجام</div>
          </div>
        </button>
      </div>
    </section>
  );
}
