"use client";

import React from "react";
import { Upload, Trash2, LinkIcon, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useBackgroundImagePicker } from "../hooks/useBackgroundImagePicker";
import { BackgroundPickerPresetsSection } from "./BackgroundPickerPresetsSection";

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
  const {
    isUploading,
    uploadError,
    setUploadError,
    showUrlInput,
    setShowUrlInput,
    fileInputRef,
    isCurrentAnImage,
    urlDraft,
    setUrlDraft,
    handleUpload,
    applyExternalUrl,
  } = useBackgroundImagePicker(customBackground, onImageChange);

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
          <button type="button" onClick={applyExternalUrl} className="px-3.5 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold shrink-0">
            {t("appearance.apply")}
          </button>
        </div>
      )}

      <BackgroundPickerPresetsSection
        customBackground={customBackground}
        bgOverlayOpacity={bgOverlayOpacity ?? 40}
        onImageChange={onImageChange}
        onOverlayOpacityChange={onOverlayOpacityChange}
      />
    </div>
  );
}
