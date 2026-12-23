"use client";

import React from "react";
import { ArrowDown, ArrowUp, RotateCcw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type {
  AppearanceConfig,
  BioSectionKey,
  PartialAppearanceConfig,
} from "@/shared/types/appearance-config.types";

interface SectionsOrderControlsProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
  onReset: () => void;
}

export function SectionsOrderControls({ config, onPatch, onReset }: SectionsOrderControlsProps) {
  const { locale } = useTranslation();
  const isEn = locale === "en";
  const isFr = locale === "fr";
  const l = (ar: string, en: string, fr: string) => (isEn ? en : isFr ? fr : ar);

  const sectionLabel: Record<BioSectionKey, string> = {
    links: l("الروابط الرئيسية", "Primary Links", "Liens principaux"),
    store: l("المتجر الرقمي", "Digital Store", "Boutique numérique"),
    booking: l("حجز الاستشارات", "Bookings", "Réservations"),
    newsletter: l("النشرة البريدية", "Newsletter", "Newsletter"),
    socials: l("أيقونات التواصل", "Social Icons", "Réseaux sociaux"),
  };

  const move = (index: number, delta: -1 | 1) => {
    const next = [...config.sectionOrder];
    const target = index + delta;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    onPatch({ sectionOrder: next });
  };

  const visibilityToggles: Array<{ key: "showStore" | "showBooking" | "showNewsletter" | "showFooterReport"; label: string }> = [
    { key: "showStore", label: l("عرض المتجر", "Show Store", "Afficher boutique") },
    { key: "showBooking", label: l("عرض الحجوزات", "Show Bookings", "Afficher réservations") },
    { key: "showNewsletter", label: l("عرض النشرة", "Show Newsletter", "Afficher newsletter") },
    { key: "showFooterReport", label: l("زر الإبلاغ في التذييل", "Footer Report Button", "Bouton signaler") },
  ];

  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-xs text-on-surface-variant">
          {l("رتّب أقسام صفحتك كما تظهر للزائر:", "Reorder how sections appear on your public page:", "Réorganisez l'ordre d'affichage des sections :")}
        </p>
        <div className="space-y-2">
          {config.sectionOrder.map((key, idx) => (
            <div
              key={key}
              className="flex items-center justify-between px-3.5 py-2.5 rounded-xl bg-surface-container border border-outline-variant/25"
            >
              <span className="text-xs font-bold text-on-surface flex items-center gap-2">
                <span className="w-5 h-5 rounded-md bg-primary/15 text-primary text-[10px] flex items-center justify-center">
                  {idx + 1}
                </span>
                {sectionLabel[key]}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={idx === 0}
                  onClick={() => move(idx, -1)}
                  className="p-1.5 rounded-lg border border-outline-variant/25 text-on-surface-variant hover:text-primary disabled:opacity-30 cursor-pointer"
                  aria-label={l("تحريك لأعلى", "Move up", "Monter")}
                >
                  <ArrowUp className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={idx === config.sectionOrder.length - 1}
                  onClick={() => move(idx, 1)}
                  className="p-1.5 rounded-lg border border-outline-variant/25 text-on-surface-variant hover:text-primary disabled:opacity-30 cursor-pointer"
                  aria-label={l("تحريك لأسفل", "Move down", "Descendre")}
                >
                  <ArrowDown className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {visibilityToggles.map((item) => {
          const active = config[item.key];
          return (
            <button
              key={item.key}
              type="button"
              onClick={() => onPatch({ [item.key]: !active })}
              className={`px-3 py-1.5 rounded-full border text-[11px] font-bold transition cursor-pointer ${
                active
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onReset}
        className="w-full py-2.5 px-4 rounded-xl border border-error/30 bg-error/10 text-error text-xs font-bold flex items-center justify-center gap-2 hover:bg-error/15 transition cursor-pointer"
      >
        <RotateCcw className="w-3.5 h-3.5" />
        <span>{l("إعادة تعيين التخصيصات المتقدمة للافتراضي", "Reset Advanced Appearance to Defaults", "Réinitialiser l'apparence avancée")}</span>
      </button>
    </div>
  );
}
