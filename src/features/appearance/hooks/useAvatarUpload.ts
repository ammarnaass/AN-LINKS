"use client";

import type React from "react";
import { useRef, useState } from "react";
import { MAX_IMAGE_FILE_SIZE, MAX_IMAGE_FILE_SIZE_MB } from "@/shared/constants/upload";
import { uploadAppearanceImage } from "../services/appearance.client";

/** Handle avatar file validation, drag/drop events, and upload state. */
export function useAvatarUpload(
  onAvatarChange: (url: string | null) => void,
  t: (key: string, vars?: Record<string, string | number>) => string,
  purpose: "background" | "avatar" = "avatar"
) {
  const [isUploading, setIsUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [showUrlInput, setShowUrlInput] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleUploadFile = async (file: File) => {
    setUploadError(null);
    if (!file.type.startsWith("image/")) {
      setUploadError(t("appearance.invalidImageType"));
      return;
    }
    if (file.size > MAX_IMAGE_FILE_SIZE) {
      setUploadError(t("appearance.maxAvatarSize", { mb: MAX_IMAGE_FILE_SIZE_MB }));
      return;
    }

    try {
      setIsUploading(true);
      const { ok, data } = await uploadAppearanceImage(file, purpose);
      if (!ok || !data.success || !data.url) {
        throw new Error(data.error || t("appearance.avatarUploadFailed"));
      }
      onAvatarChange(data.url);
    } catch (err: unknown) {
      setUploadError(err instanceof Error ? err.message : t("appearance.avatarUploadError"));
    } finally {
      setIsUploading(false);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) void handleUploadFile(file);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) void handleUploadFile(file);
  };

  return {
    isUploading, uploadError, isDragging, setIsDragging,
    showUrlInput, setShowUrlInput, fileInputRef, handleFileChange, handleDrop,
  };
}
