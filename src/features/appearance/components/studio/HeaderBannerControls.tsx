"use client";

import React from "react";
import { Loader2, Trash2, Upload } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { AppearanceConfig, PartialAppearanceConfig } from "@/shared/types/appearance-config.types";
import { useAvatarUpload } from "../../hooks/useAvatarUpload";

interface StudioControlProps {
  config: AppearanceConfig;
  onPatch: (patch: PartialAppearanceConfig) => void;
}

export function HeaderBannerControls({ config, onPatch }: StudioControlProps) {
  const { locale, t } = useTranslation();
  const isEn = locale === "en";
  const isFr = locale === "fr";
  const l = (ar: string, en: string, fr: string) => (isEn ? en : isFr ? fr : ar);
  const { isUploading, uploadError, fileInputRef, handleFileChange } = useAvatarUpload(
    (url) => onPatch({ coverBannerUrl: url }),
    t,
    "background"
  );

  const toggleItems: Array<{ key: "showBio" | "showLocation" | "showShareQr" | "showLinksCount" | "avatarGlow"; label: string }> = [
    { key: "showBio", label: l("إظهار النبذة", "Show Bio", "Afficher la bio") },
    { key: "showLocation", label: l("إظهار الموقع", "Show Location", "Afficher le lieu") },
    { key: "showShareQr", label: l("إظهار زر QR", "Show QR Button", "Afficher le QR") },
    { key: "showLinksCount", label: l("عداد الروابط", "Links Count", "Nb. de liens") },
    { key: "avatarGlow", label: l("توهج الصورة", "Avatar Glow", "Halo d'avatar") },
  ];

  return (
    <div className="space-y-4 pt-3 border-t border-outline-variant/15">
      <div className="space-y-2">
        <label className="text-xs font-bold text-on-surface block">
          {l("صورة الغلاف العلوي (Banner)", "Cover Banner Image", "Image de bannière")}
        </label>
        <div className="flex flex-wrap gap-2">
          <input
            type="url"
            value={config.coverBannerUrl || ""}
            onChange={(e) => onPatch({ coverBannerUrl: e.target.value.trim() || null })}
            placeholder="https://..."
            className="flex-1 min-w-[180px] px-3 py-2 rounded-xl bg-surface-container border border-outline-variant/30 text-xs text-on-surface focus:outline-none focus:border-primary"
          />
          <input
            ref={fileInputRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            className="hidden"
          />
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-3 py-2 rounded-xl bg-surface-container-high border border-outline-variant/30 text-xs font-bold text-on-surface flex items-center gap-1.5 hover:border-primary cursor-pointer disabled:opacity-50"
          >
            {isUploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5 text-primary" />}
            <span>{t("appearance.uploadFromDevice")}</span>
          </button>
          {config.coverBannerUrl && (
            <button
              type="button"
              onClick={() => onPatch({ coverBannerUrl: null })}
              className="px-2.5 py-2 rounded-xl bg-error/10 border border-error/25 text-error text-xs font-bold cursor-pointer"
              title={t("appearance.remove")}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
        {uploadError && <p className="text-[11px] text-error font-semibold">{uploadError}</p>}
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("ارتفاع الغلاف", "Banner Height", "Hauteur bannière")}</span>
            <span className="text-primary font-bold">{config.coverBannerHeight}px</span>
          </span>
          <input
            type="range"
            min={80}
            max={240}
            step={4}
            value={config.coverBannerHeight}
            onChange={(e) => onPatch({ coverBannerHeight: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>

        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("شفافية الغلاف", "Banner Opacity", "Opacité bannière")}</span>
            <span className="text-primary font-bold">{config.coverBannerOpacity}%</span>
          </span>
          <input
            type="range"
            min={10}
            max={100}
            step={5}
            value={config.coverBannerOpacity}
            onChange={(e) => onPatch({ coverBannerOpacity: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <label className="space-y-1.5 block">
          <span className="text-xs font-semibold text-on-surface-variant flex justify-between">
            <span>{l("حجم الصورة الشخصية", "Avatar Size", "Taille avatar")}</span>
            <span className="text-primary font-bold">{config.avatarSize}px</span>
          </span>
          <input
            type="range"
            min={64}
            max={140}
            step={4}
            value={config.avatarSize}
            onChange={(e) => onPatch({ avatarSize: Number(e.target.value) })}
            className="w-full accent-primary cursor-pointer"
          />
        </label>

        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-on-surface-variant block">
            {l("محاذاة الرأس", "Header Alignment", "Alignement en-tête")}
          </span>
          <div className="grid grid-cols-2 gap-2">
            {(["center", "start"] as const).map((align) => (
              <button
                key={align}
                type="button"
                onClick={() => onPatch({ headerAlign: align })}
                className={`py-2 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  config.headerAlign === align
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {align === "center" ? l("وسط", "Center", "Centre") : l("بداية", "Start", "Début")}
              </button>
            ))}
          </div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {toggleItems.map((item) => {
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
    </div>
  );
}
