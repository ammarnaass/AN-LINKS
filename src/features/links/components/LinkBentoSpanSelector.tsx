"use client";

import React from "react";
import { LayoutGrid } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface LinkBentoSpanSelectorProps {
  value?: string | null;
  onChange: (span: "1x1" | "2x1" | "1x2" | "2x2") => void;
}

export function LinkBentoSpanSelector({ value, onChange }: LinkBentoSpanSelectorProps) {
  const { t } = useTranslation();
  const active = value || "1x1";

  const BENTO_SPANS = [
    { id: "1x1", label: t("links.bento1x1") },
    { id: "2x1", label: t("links.bento2x1") },
    { id: "1x2", label: t("links.bento1x2") },
    { id: "2x2", label: t("links.bento2x2") },
  ] as const;

  return (
    <div className="space-y-1.5 pt-1">
      <label className="font-semibold text-on-surface flex items-center gap-1.5">
        <LayoutGrid className="w-3.5 h-3.5 text-primary" />
        <span>{t("links.bentoTitle")}</span>
      </label>
      <div className="grid grid-cols-4 gap-2">
        {BENTO_SPANS.map((sp) => (
          <button
            key={sp.id}
            type="button"
            onClick={() => onChange(sp.id)}
            className={`py-1.5 px-2 rounded-lg text-center font-medium transition cursor-pointer ${
              active === sp.id
                ? "bg-primary text-on-primary font-bold shadow-sm"
                : "bg-surface-container hover:bg-surface-container-highest text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {sp.label}
          </button>
        ))}
      </div>
    </div>
  );
}
