"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { MAX_IMAGE_FILE_SIZE, MAX_IMAGE_FILE_SIZE_MB } from "@/shared/constants/upload";
import { sanitizeThumbnailUrl } from "@/shared/utils";
import { LinkData } from "../types/links.types";
import { uploadLinkThumbnail } from "../services/links.client";

/** Manages thumbnail file upload and external URL validation for a link card. */
export function useLinkThumbnailUpload(link: LinkData, onUpdate: (updated: LinkData) => void) {
  const { t } = useTranslation();
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const [urlInput, setUrlInput] = useState(link.thumbnailUrl || "");
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setUrlInput(link.thumbnailUrl || "");
  }, [link.thumbnailUrl]);

  const handleUpload = async (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith("image/")) {
      setUploadError(t("links.invalidImageFile"));
      return;
    }
    if (file.size > MAX_IMAGE_FILE_SIZE) {
      setUploadError(t("links.maxImageSize", { mb: MAX_IMAGE_FILE_SIZE_MB }));
      return;
    }

    try {
      setIsUploading(true);
      const { ok, data } = await uploadLinkThumbnail(file);
      if (!ok || !data.success || !data.url) {
        throw new Error(data.error || t("links.uploadFailed"));
      }
      onUpdate({ ...link, thumbnailUrl: data.url });
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : t("links.uploadError"));
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const applyExternalUrl = () => {
    setUploadError(null);
    const trimmed = urlInput.trim();
    if (!trimmed) {
      onUpdate({ ...link, thumbnailUrl: null });
      return;
    }
    const checked = sanitizeThumbnailUrl(trimmed);
    if (!checked.valid || !checked.normalizedUrl) {
      setUploadError(checked.error || t("links.invalidThumbUrl"));
      return;
    }
    onUpdate({ ...link, thumbnailUrl: checked.normalizedUrl });
  };

  return {
    isUploading,
    uploadError,
    showUrlInput,
    setShowUrlInput,
    urlInput,
    setUrlInput,
    fileInputRef,
    handleUpload,
    applyExternalUrl,
  };
}
