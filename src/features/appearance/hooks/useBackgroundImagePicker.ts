"use client";

import { useEffect, useRef, useState } from "react";
import { MAX_IMAGE_FILE_SIZE, MAX_IMAGE_FILE_SIZE_MB } from "@/shared/constants/upload";
import { useTranslation } from "@/shared/i18n";
import { sanitizeThumbnailUrl } from "@/shared/utils";
import { uploadAppearanceImage } from "../services/appearance.client";

/** Manages custom background image upload and external URL state for bio themes. */
export function useBackgroundImagePicker(
  customBackground: string | null | undefined,
  onImageChange: (url: string | null) => void
) {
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

  return {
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
  };
}
