"use client";

import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { uploadNfcCardMedia } from "../services/nfc-card.client";

/** Manages custom NFC card photo/logo upload state without exposing service calls in UI components. */
export function useNfcMediaUpload(onUploaded: (url: string) => void) {
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const handleUploadFile = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    const res = await uploadNfcCardMedia(file);
    setUploading(false);
    if (!res.ok || !res.url) {
      setUploadError(res.error || t("nfcStudio.uploadMediaError"));
      return;
    }
    onUploaded(res.url);
  };

  return { uploading, uploadError, handleUploadFile };
}
