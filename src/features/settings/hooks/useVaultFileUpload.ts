"use client";

import type React from "react";
import { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  presignVaultUpload,
  putVaultFileToPresignedUrl,
  uploadVaultFileDirect,
} from "../services/settings-commerce.client";
import type { VaultUploadMeta } from "../types/settings.types";

const MAX_CLIENT_VAULT_BYTES = 25 * 1024 * 1024;
const SERVERLESS_DIRECT_LIMIT_BYTES = 4 * 1024 * 1024;

/** Uploads digital product vault assets via presigned URL or direct multipart upload. */
export function useVaultFileUpload(
  onUploaded: (meta: VaultUploadMeta | null) => void,
  onError: (msg: string) => void
) {
  const { t } = useTranslation();
  const [uploading, setUploading] = useState(false);

  async function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size <= 0 || file.size > MAX_CLIENT_VAULT_BYTES) {
      onError(t("settings.vaultUploadFail"));
      e.target.value = "";
      return;
    }

    setUploading(true);
    try {
      const { ok: presignOk, data: pData } = await presignVaultUpload(
        file.name,
        file.type || "application/octet-stream",
        file.size
      );
      if (presignOk) {
        if (pData.mode === "presign" && pData.uploadUrl) {
          const uploadedOk = await putVaultFileToPresignedUrl(
            pData.uploadUrl,
            pData.vaultContentType || "application/octet-stream",
            file
          );
          if (!uploadedOk) {
            onError(t("settings.vaultUploadFail"));
            return;
          }
          onUploaded({
            vaultAssetKey: pData.vaultAssetKey || "",
            vaultFileName: pData.vaultFileName || file.name,
            vaultContentType: pData.vaultContentType || "application/octet-stream",
          });
          return;
        }
      }
      if (file.size > SERVERLESS_DIRECT_LIMIT_BYTES) {
        onError(t("settings.vaultUploadFail"));
        return;
      }

      const { ok, data: d } = await uploadVaultFileDirect(file);
      if (!ok || !d.success) {
        onError(d.error || t("settings.vaultUploadFail"));
        return;
      }
      onUploaded({
        vaultAssetKey: d.vaultAssetKey || "",
        vaultFileName: d.vaultFileName || file.name,
        vaultContentType: d.vaultContentType || "application/octet-stream",
      });
    } catch {
      onError(t("settings.vaultUploadNetErr"));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return { uploading, handleFile };
}
