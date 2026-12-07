"use client";

import React from "react";
import { Check } from "lucide-react";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { getAccentContrastTextClass } from "@/shared/i18n/utils/accent-contrast";
import { THEMES, ThemeConfig } from "../constants/themes";

interface ThemePresetsGridProps {
  selectedThemeKey: string;
  onSelectTheme: (theme: ThemeConfig) => void;
}

const ALIAS_MAP: Record<string, string> = {
  midnight: "slateMinimal",
  sunset: "sunsetFire",
  violet: "neonPurple",
  slate: "slateMinimal",
  default: "pureWhite",
};

export function ThemePresetsGrid({ selectedThemeKey, onSelectTheme }: ThemePresetsGridProps) {
  const { t, locale, direction } = useTranslation();
  const normalizedKey = ALIAS_MAP[selectedThemeKey] || selectedThemeKey;

  const PRESET_LIST = [
    { id: "layanDark", badge: t("appearance.presetBadges.dark"), badgeColor: "bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border-emerald-500/20" },
    { id: "rawabetLight", badge: t("appearance.presetBadges.luxury"), badgeColor: "bg-amber-500/10 text-amber-700 dark:text-amber-400 border-amber-500/20" },
    { id: "emerald", badge: t("appearance.presetBadges.neon"), badgeColor: "bg-green-500/10 text-green-700 dark:text-green-400 border-green-500/20" },
    { id: "neonPurple", badge: t("appearance.presetBadges.neon"), badgeColor: "bg-purple-500/10 text-purple-700 dark:text-purple-400 border-purple-500/20" },
    { id: "oceanBlue", badge: t("appearance.presetBadges.dark"), badgeColor: "bg-sky-500/10 text-sky-700 dark:text-sky-400 border-sky-500/20" },
    { id: "sunsetFire", badge: t("appearance.presetBadges.dark"), badgeColor: "bg-orange-500/10 text-orange-700 dark:text-orange-400 border-orange-500/20" },
    { id: "desertSand", badge: t("appearance.presetBadges.light"), badgeColor: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20" },
    { id: "slateMinimal", badge: t("appearance.presetBadges.dark"), badgeColor: "bg-slate-500/10 text-slate-700 dark:text-slate-300 border-slate-500/20" },
    { id: "rosePastel", badge: t("appearance.presetBadges.light"), badgeColor: "bg-rose-500/10 text-rose-700 dark:text-rose-400 border-rose-500/20" },
    { id: "cyberDark", badge: t("appearance.presetBadges.neon"), badgeColor: "bg-cyan-500/10 text-cyan-700 dark:text-cyan-400 border-cyan-500/20" },
    { id: "freshDawn", badge: t("appearance.presetBadges.fresh"), badgeColor: "bg-teal-500/10 text-teal-700 dark:text-teal-400 border-teal-500/20" },
    { id: "pureWhite", badge: t("appearance.presetBadges.light"), badgeColor: "bg-blue-500/10 text-blue-700 dark:text-blue-400 border-blue-500/20" },
  ];

  return (
    <section className="bg-surface-container-low rounded-2xl p-6 shadow-xl border border-outline-variant/30 space-y-4">
      <div className="flex items-center justify-between pb-4 border-b border-surface-container-highest/60">
        <div className="flex items-center gap-3">
          <span className="w-8 h-8 rounded-lg bg-secondary/10 text-secondary flex items-center justify-center">
            <span className="material-symbols-outlined text-[20px]">style</span>
          </span>
          <div>
            <h3 className="font-bold text-on-surface text-base">{t("appearance.presetsTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("appearance.presetsSubtitle")}</p>
          </div>
        </div>
        <span className="text-xs text-tertiary font-semibold">{t("appearance.presetsCount")}</span>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3">
        {PRESET_LIST.map(({ id, badge, badgeColor }) => {
          const theme = THEMES[id];
          if (!theme) return null;
          const isActive = normalizedKey === id;
          const themeLabel = locale === "ar" ? theme.nameAr.split(" (")[0] : theme.name;

          return (
            <button
              key={theme.id}
              type="button"
              onClick={() => onSelectTheme(theme)}
              className={`relative flex flex-col items-center p-3 rounded-2xl border transition-all duration-200 cursor-pointer text-start group ${
                isActive
                  ? "border-primary bg-surface-container shadow-[0_0_20px_rgba(78,222,163,0.2)] ring-2 ring-primary/30"
                  : "border-outline-variant/30 bg-surface-container-low hover:border-outline-variant hover:bg-surface-container"
              }`}
              dir={direction}
            >
              <div
                className="w-full h-16 rounded-xl border border-outline-variant/30 flex items-center justify-center p-2 mb-2 relative overflow-hidden shadow-inner"
                style={{ backgroundColor: theme.surfaceColor }}
              >
                <div
                  className={`w-3/4 h-5 rounded-lg shadow-sm flex items-center justify-center text-[10px] font-bold ${getAccentContrastTextClass(theme.accentColor)} transition-transform group-hover:scale-105`}
                  style={{ backgroundColor: theme.accentColor }}
                >
                  <span>{t("appearance.presetSampleBtn")}</span>
                </div>

                {isActive && (
                  <div className="absolute top-1.5 end-1.5 w-5 h-5 rounded-full bg-primary text-on-primary flex items-center justify-center shadow">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
              </div>

              <div className="w-full flex items-center justify-between gap-1 mt-0.5">
                <span className={`${getFontClass(locale)} text-xs font-bold text-on-surface truncate flex-1 text-start`}>
                  {themeLabel}
                </span>
                <span className={`text-[10px] px-1.5 py-0.5 rounded-md border font-medium whitespace-nowrap ${badgeColor}`}>
                  {badge}
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </section>
  );
}
