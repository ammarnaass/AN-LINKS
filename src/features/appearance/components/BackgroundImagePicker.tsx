"use client";

import React, { useState, useRef, useEffect } from "react";
import { Upload, Trash2, LinkIcon, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { MAX_IMAGE_FILE_SIZE, MAX_IMAGE_FILE_SIZE_MB } from "@/shared/constants/upload";
import { sanitizeThumbnailUrl } from "@/shared/utils";
import { uploadAppearanceImage } from "../services/appearance.client";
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
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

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
      const { ok, data } = await uploadAppearanceImage(file, "background");
      if (!ok || !data.success || !data.url) throw new Error(data.error || t("appearance.bgUploadFailed"));
      onImageChange(data.url);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : t("appearance.avatarUploadError"));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const applyExternalUrl = () => {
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
