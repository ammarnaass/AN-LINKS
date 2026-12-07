"use client";

import React, { useState } from "react";
import { Upload, Lock, Loader2, CheckCircle2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

const MAX_CLIENT_VAULT_BYTES = 25 * 1024 * 1024;
const SERVERLESS_DIRECT_LIMIT_BYTES = 4 * 1024 * 1024;
const VAULT_ACCEPT_ATTR = ".pdf,.zip,.mp3,.m4a,.mp4,.webm,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.txt";

export interface VaultUploadMeta {
  vaultAssetKey: string;
  vaultFileName: string;
  vaultContentType: string;
}

interface VaultFileUploaderProps {
  value: VaultUploadMeta | null;
  onUploaded: (meta: VaultUploadMeta | null) => void;
  onError: (msg: string) => void;
}

export function VaultFileUploader({ value, onUploaded, onError }: VaultFileUploaderProps) {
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
      const presignRes = await fetch("/api/products/vault/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode: "presign",
          fileName: file.name,
          mimeType: file.type || "application/octet-stream",
          size: file.size,
        }),
      });
      if (presignRes.ok) {
        const pData = await presignRes.json();
        if (pData?.mode === "presign" && pData.uploadUrl) {
          const putRes = await fetch(pData.uploadUrl, {
            method: "PUT",
            headers: { "Content-Type": pData.vaultContentType || "application/octet-stream" },
            body: file,
          });
          if (!putRes.ok) {
            onError(t("settings.vaultUploadFail"));
            return;
          }
          onUploaded({
            vaultAssetKey: pData.vaultAssetKey,
            vaultFileName: pData.vaultFileName,
            vaultContentType: pData.vaultContentType,
          });
          return;
        }
      }
      if (file.size > SERVERLESS_DIRECT_LIMIT_BYTES) {
        onError(t("settings.vaultUploadFail"));
        return;
      }

      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/products/vault/upload", { method: "POST", body: fd });
      const d = await res.json().catch(() => null);
      if (!res.ok || !d?.success) {
        onError(d?.error || t("settings.vaultUploadFail"));
        return;
      }
      onUploaded({
        vaultAssetKey: d.vaultAssetKey,
        vaultFileName: d.vaultFileName,
        vaultContentType: d.vaultContentType,
      });
    } catch {
      onError(t("settings.vaultUploadNetErr"));
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="flex items-center gap-2">
      <label className="px-3 py-2 rounded-xl bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 text-[11px] font-bold flex items-center gap-1.5 cursor-pointer shrink-0">
        {uploading ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
        <span>{uploading ? t("settings.vaultUploading") : t("settings.vaultUploadBtn")}</span>
        <input type="file" accept={VAULT_ACCEPT_ATTR} className="hidden" onChange={handleFile} />
      </label>
      {value && (
        <span className="text-[11px] text-emerald-400 flex items-center gap-1 truncate">
          <Lock className="w-3 h-3 shrink-0" />
          <CheckCircle2 className="w-3 h-3 shrink-0" />
          <span className="truncate">{value.vaultFileName}</span>
        </span>
      )}
    </div>
  );
}
