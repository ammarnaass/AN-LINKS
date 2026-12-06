"use client";

import React, { useState, useRef, useEffect } from "react";
import Image from "next/image";
import { Upload, Trash2, LinkIcon, Loader2, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { MAX_IMAGE_FILE_SIZE, MAX_IMAGE_FILE_SIZE_MB } from "@/shared/constants/upload";
import { sanitizeThumbnailUrl } from "@/shared/utils";

interface BackgroundImagePickerProps {
  customBackground?: string | null;
  bgOverlayOpacity?: number | null;
  onImageChange: (url: string | null) => void;
  onOverlayOpacityChange: (opacity: number) => void;
}

export function BackgroundImagePicker({
  customBackground,
  bgOverlayOpacity = 40,
  onImageChange,
  onOverlayOpacityChange,
}: BackgroundImagePickerProps) {
  const { t } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const CURATED_BACKGROUND_PRESETS = [
    { url: "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?w=1200&auto=format&fit=crop&q=80", label: t("appearance.bgPresets.darkAbstract") },
    { url: "https://images.unsplash.com/photo-1579546929518-9e396f3cc809?w=1200&auto=format&fit=crop&q=80", label: t("appearance.bgPresets.colorfulGradient") },
    { url: "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=1200&auto=format&fit=crop&q=80", label: t("appearance.bgPresets.scenicNature") },
    { url: "https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&auto=format&fit=crop&q=80", label: t("appearance.bgPresets.techCircuit") },
    { url: "https://images.unsplash.com/photo-1519681393784-d120267933ba?w=1200&auto=format&fit=crop&q=80", label: t("appearance.bgPresets.starsMountains") },
    { url: "https://images.unsplash.com/photo-1507525428034-b723cf961d3e?w=1200&auto=format&fit=crop&q=80", label: t("appearance.bgPresets.calmBeach") },
  ];

  const isCurrentAnImage = Boolean(
    customBackground &&
      (customBackground.startsWith("/uploads/") ||
        customBackground.startsWith("http://") ||
        customBackground.startsWith("https://"))
  );
  const [urlDraft, setUrlDraft] = useState(isCurrentAnImage && customBackground ? customBackground : "");

  useEffect(() => {
    setUrlDraft(isCurrentAnImage && customBackground ? customBackground : "");
  }, [customBackground, isCurrentAnImage]);

  const handleUpload = async (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith("image/")) {
      setUploadError(t("appearance.invalidImageType"));
      return;
    }
    if (file.size > MAX_IMAGE_FILE_SIZE) {
      setUploadError(t("appearance.maxBgSize", { mb: MAX_IMAGE_FILE_SIZE_MB }));
      return;
    }

    try {
      setIsUploading(true);
      const formData = new FormData();
      formData.append("file", file);

      const res = await fetch("/api/upload?purpose=background", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || t("appearance.bgUploadFailed"));
      }

      onImageChange(data.url);
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : t("appearance.avatarUploadError");
      setUploadError(msg);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <button
            type="button"
            disabled={isUploading}
            onClick={() => fileInputRef.current?.click()}
            className="px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shadow-sm hover:opacity-90 transition flex items-center gap-1.5 disabled:opacity-50"
          >
            {isUploading ? (
              <>
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
                <span>{t("appearance.uploading")}</span>
              </>
            ) : (
              <>
                <Upload className="w-3.5 h-3.5" />
                <span>{t("appearance.uploadFromDevice")}</span>
              </>
            )}
          </button>

          {isCurrentAnImage && (
            <button
              type="button"
              onClick={() => onImageChange(null)}
              className="px-3 py-2 rounded-xl bg-surface-container-high text-error hover:bg-error-container/30 text-xs font-medium transition flex items-center gap-1"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t("appearance.removeBg")}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setShowUrlInput(!showUrlInput)}
            className="px-3 py-2 rounded-xl bg-surface-container text-on-surface-variant hover:text-on-surface text-xs font-medium transition flex items-center gap-1"
          >
            <LinkIcon className="w-3.5 h-3.5" />
            <span>{showUrlInput ? t("appearance.hideLink") : t("appearance.externalUrl")}</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp"
          onChange={(e) => {
            const f = e.target.files?.[0];
            if (f) handleUpload(f);
          }}
          className="hidden"
        />
      </div>

      {uploadError && <p className="text-xs text-error font-medium">{uploadError}</p>}

      {showUrlInput && (
        <div className="flex items-center gap-2">
          <input
            type="text"
            placeholder="https://images.unsplash.com/photo-..."
            value={urlDraft}
            onChange={(e) => {
              setUrlDraft(e.target.value);
              setUploadError(null);
            }}
            dir="ltr"
            className="flex-1 px-3.5 py-2 bg-surface-container-lowest text-on-surface rounded-xl text-xs border border-outline-variant/40 focus:outline-none focus:border-primary text-start"
          />
          <button
            type="button"
            onClick={() => {
              setUploadError(null);
              const trimmed = urlDraft.trim();
              if (!trimmed) {
                onImageChange(null);
                return;
              }
              const check = sanitizeThumbnailUrl(trimmed);
              if (!check.valid || !check.normalizedUrl) {
                setUploadError(check.error || t("appearance.invalidImageUrl"));
                return;
              }
              onImageChange(check.normalizedUrl);
            }}
            className="px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shrink-0"
          >
            {t("appearance.apply")}
          </button>
        </div>
      )}

      <div className="p-3.5 rounded-xl bg-surface-container/60 border border-outline-variant/30 space-y-2">
        <div className="flex items-center justify-between text-xs">
          <label className="font-semibold text-on-surface">{t("appearance.overlayOpacityLabel")}</label>
          <span className="font-mono text-primary font-bold">{bgOverlayOpacity ?? 40}%</span>
        </div>
        <input
          type="range"
          min="0"
          max="80"
          step="5"
          value={bgOverlayOpacity ?? 40}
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
          {CURATED_BACKGROUND_PRESETS.map((preset) => {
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
                <Image unoptimized width={240} height={80} src={preset.url} alt={preset.label} className="w-full h-full object-cover group-hover:scale-110 transition duration-300" />
                <div className="absolute inset-0 bg-black/40 flex items-end p-2">
                  <span className="text-[11px] font-bold text-white drop-shadow">{preset.label}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
