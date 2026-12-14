"use client";

import React from "react";
import { Upload, Lock, Loader2, CheckCircle2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { useVaultFileUpload } from "../../hooks/useVaultFileUpload";
import type { VaultUploadMeta } from "../../types/settings.types";

const VAULT_ACCEPT_ATTR = ".pdf,.zip,.mp3,.m4a,.mp4,.webm,.png,.jpg,.jpeg,.webp,.docx,.xlsx,.txt";

interface VaultFileUploaderProps {
  value: VaultUploadMeta | null;
  onUploaded: (meta: VaultUploadMeta | null) => void;
  onError: (msg: string) => void;
}

export function VaultFileUploader({ value, onUploaded, onError }: VaultFileUploaderProps) {
  const { t } = useTranslation();
  const { uploading, handleFile } = useVaultFileUpload(onUploaded, onError);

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
