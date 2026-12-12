"use client";

import React from "react";
import Image from "next/image";
import { Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

const PRESET_BG_DEFS = [
  { url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80", key: "appearance.bgPresets.darkAbstract" },
  { url: "https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=1200&auto=format&fit=crop&q=80", key: "appearance.bgPresets.colorfulGradient" },
  { url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=80", key: "appearance.bgPresets.scenicNature" },
  { url: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80", key: "appearance.bgPresets.techCircuit" },
  { url: "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&auto=format&fit=crop&q=80", key: "appearance.bgPresets.starsMountains" },
  { url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80", key: "appearance.bgPresets.calmBeach" },
] as const;

/** Overlay opacity slider and curated background photo presets grid. */
export function BackgroundPickerPresetsSection({
  customBackground,
  bgOverlayOpacity,
  onImageChange,
  onOverlayOpacityChange,
}: {
  customBackground?: string | null;
  bgOverlayOpacity: number;
  onImageChange: (url: string) => void;
  onOverlayOpacityChange: (opacity: number) => void;
}) {
  const { t } = useTranslation();

  return (
    <>
      <div className="p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/30 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <label className="font-semibold text-on-surface">{t("appearance.overlayOpacityLabel")}</label>
          <span className="font-mono text-primary font-bold">{bgOverlayOpacity}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="80"
          step="5"
          value={bgOverlayOpacity}
          onChange={(e) => onOverlayOpacityChange(parseInt(e.target.value, 10))}
          className="w-full accent-primary cursor-pointer"
        />
        <p className="text-[11px] text-on-surface-variant">{t("appearance.overlayOpacityHint")}</p>
      </div>

      <div>
        <label className="block text-xs font-semibold text-on-surface mb-2 flex items-center gap-1.5">
          <Sparkles className="w-3.5 h-3.5 text-primary" />
          <span>{t("appearance.curatedBgLabel")}</span>
        </label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {PRESET_BG_DEFS.map((preset) => {
            const label = t(preset.key);
            const isSelected = customBackground === preset.url;
            return (
              <button
                key={preset.url}
                type="button"
                onClick={() => onImageChange(preset.url)}
                className={`relative h-20 rounded-xl overflow-hidden border transition-all group ${
                  isSelected ? "ring-2 ring-primary border-primary shadow-lg scale-[1.02]" : "border-white/10 hover:border-white/30"
                }`}
              >
                <Image unoptimized width={240} height={80} src={preset.url} alt={label} className="w-full h-full object-cover group-hover:scale-110 transition duration-300" />
                <div className="absolute inset-0 bg-black/40 flex items-end p-2">
                  <span className="text-[11px] font-bold text-white drop-shadow">{label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </>
  );
}
