"use client";

import React from "react";
import { LayoutGrid, List } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface LayoutModePickerProps {
  layoutMode: string;
  onLayoutModeChange: (mode: "LIST" | "BENTO_2D") => void;
}

export function LayoutModePicker({ layoutMode = "LIST", onLayoutModeChange }: LayoutModePickerProps) {
  const { t } = useTranslation();
  const active = layoutMode === "BENTO_2D" ? "BENTO_2D" : "LIST";

  return (
    <section className="bg-surface-container-low rounded-2xl p-6 shadow-xl border border-outline-variant/30 space-y-4">
      <div className="flex items-center gap-3 pb-3 border-b border-surface-container-highest/60">
        <span className="w-8 h-8 rounded-lg bg-primary/10 text-primary flex items-center justify-center">
          <LayoutGrid className="w-4 h-4" />
        </span>
        <div>
          <h3 className="font-bold text-on-surface text-base">{t("appearance.layoutModeTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("appearance.layoutModeSubtitle")}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onLayoutModeChange("LIST")}
          className={`p-3.5 rounded-xl border text-start transition flex items-start gap-2.5 cursor-pointer ${
            active === "LIST"
              ? "bg-surface-container-high border-primary ring-2 ring-primary/40 shadow"
              : "bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <List className="w-4 h-4 mt-0.5 text-primary shrink-0" />
          <div>
            <div className="font-bold text-xs text-on-surface">{t("appearance.layoutListTitle")}</div>
            <div className="text-[11px] text-on-surface-variant mt-0.5">{t("appearance.layoutListDesc")}</div>
          </div>
        </button>

        <button
          type="button"
          onClick={() => onLayoutModeChange("BENTO_2D")}
          className={`p-3.5 rounded-xl border text-start transition flex items-start gap-2.5 cursor-pointer ${
            active === "BENTO_2D"
              ? "bg-surface-container-high border-primary ring-2 ring-primary/40 shadow"
              : "bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
          }`}
        >
          <LayoutGrid className="w-4 h-4 mt-0.5 text-primary shrink-0" />
          <div>
            <div className="font-bold text-xs text-on-surface">{t("appearance.layoutBentoTitle")}</div>
            <div className="text-[11px] text-on-surface-variant mt-0.5">{t("appearance.layoutBentoDesc")}</div>
          </div>
        </button>
      </div>
    </section>
  );
}
