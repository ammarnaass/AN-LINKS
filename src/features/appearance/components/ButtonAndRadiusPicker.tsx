"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";

interface ButtonAndRadiusPickerProps {
  buttonStyle: string;
  borderRadius: string;
  buttonShadow: string;
  onStyleChange: (style: string) => void;
  onRadiusChange: (radius: string) => void;
  onShadowChange: (shadow: string) => void;
}

const normalizeRadius = (r: string): string => {
  if (r === "none") return "rounded-none";
  if (r === "sm") return "rounded-md";
  if (r === "md" || r === "lg") return "rounded-xl";
  if (r === "full") return "rounded-full";
  return r;
};

export function ButtonAndRadiusPicker({
  buttonStyle,
  borderRadius,
  buttonShadow,
  onStyleChange,
  onRadiusChange,
  onShadowChange,
}: ButtonAndRadiusPickerProps) {
  const { t } = useTranslation();
  const currentRadius = normalizeRadius(borderRadius);

  const BUTTON_STYLE_OPTIONS = [
    { id: "filled", label: t("appearance.btnFilled") },
    { id: "glass", label: t("appearance.btnGlass") },
    { id: "soft", label: t("appearance.btnSoft") },
    { id: "outline", label: t("appearance.btnOutline") },
  ];

  const RADIUS_OPTIONS = [
    { id: "rounded-none", label: t("appearance.radNone") },
    { id: "rounded-md", label: t("appearance.radSm") },
    { id: "rounded-xl", label: t("appearance.radXl") },
    { id: "rounded-full", label: t("appearance.radFull") },
  ];

  const SHADOW_OPTIONS = [
    { id: "none", label: t("appearance.shNone") },
    { id: "soft", label: t("appearance.shSoft") },
    { id: "strong", label: t("appearance.shStrong") },
    { id: "glow", label: t("appearance.shGlow") },
  ];

  return (
    <section className="bg-surface-container-low rounded-2xl p-6 shadow-xl border border-outline-variant/30 space-y-5">
      <div className="flex items-center justify-between pb-4 border-b border-surface-container-highest/60">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-tertiary/10 text-tertiary flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">animation</span>
          </span>
          <div>
            <h3 className="font-bold text-on-surface text-base">{t("appearance.buttonsSectionTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("appearance.buttonsSectionSubtitle")}</p>
          </div>
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-on-surface mb-2">{t("appearance.buttonStyleLabel")}</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {BUTTON_STYLE_OPTIONS.map((st) => (
            <button
              key={st.id}
              type="button"
              onClick={() => onStyleChange(st.id)}
              className={`p-3 rounded-xl border text-center transition text-xs font-semibold ${
                buttonStyle === st.id
                  ? "bg-surface-container-high border-primary text-primary ring-1 ring-primary shadow-sm"
                  : "bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-on-surface mb-2">{t("appearance.cornerRadiusLabel")}</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {RADIUS_OPTIONS.map((rad) => (
            <button
              key={rad.id}
              type="button"
              onClick={() => onRadiusChange(rad.id)}
              className={`p-3 rounded-xl border text-center transition text-xs font-semibold ${
                currentRadius === rad.id
                  ? "bg-surface-container-high border-primary text-primary ring-1 ring-primary shadow-sm"
                  : "bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {rad.label}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block text-xs font-semibold text-on-surface mb-2">{t("appearance.buttonShadowLabel")}</label>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {SHADOW_OPTIONS.map((sh) => (
            <button
              key={sh.id}
              type="button"
              onClick={() => onShadowChange(sh.id)}
              className={`p-3 rounded-xl border text-center transition text-xs font-semibold ${
                (buttonShadow || "none") === sh.id
                  ? "bg-surface-container-high border-primary text-primary ring-1 ring-primary shadow-sm"
                  : "bg-surface-container border-outline-variant/30 text-on-surface-variant hover:text-on-surface"
              }`}
            >
              {sh.label}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
