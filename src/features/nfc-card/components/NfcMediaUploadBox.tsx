"use client";

import React, { useRef } from "react";
import { Upload, Trash2, ImageIcon } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton } from "@/shared/ui";
import type {
  NfcCardConfigDTO,
  NfcDesignConfig,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";
import { useNfcMediaUpload } from "../hooks/useNfcMediaUpload";
import { NfcPhotoStyleGrid } from "./NfcPhotoStyleGrid";

interface NfcMediaUploadBoxProps {
  card: NfcCardConfigDTO;
  design: NfcDesignConfig;
  onPatchCard: (patch: UpdateNfcCardInput) => void;
  onPatchDesign: (patch: PartialNfcDesignConfig) => void;
}

/** Toggle, upload source picker, and visual style controls for the NFC card avatar image. */
export function NfcMediaUploadBox({
  card,
  design,
  onPatchCard,
  onPatchDesign,
}: NfcMediaUploadBoxProps) {
  const { t } = useTranslation();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const { uploading, uploadError, handleUploadFile } = useNfcMediaUpload((url) =>
    onPatchDesign({ photoSource: "custom", customPhotoUrl: url })
  );

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    await handleUploadFile(file);
  };

  return (
    <div className="space-y-4">
      <label className="flex items-center justify-between gap-3 p-3 rounded-xl bg-surface-container border border-outline-variant/20 cursor-pointer">
        <span className="text-xs font-semibold text-on-surface">{t("nfcStudio.toggleAvatar")}</span>
        <input
          type="checkbox"
          checked={card.showAvatar}
          onChange={(e) => onPatchCard({ showAvatar: e.target.checked })}
          className="w-4 h-4 accent-primary rounded"
        />
      </label>

      {card.showAvatar && (
        <div className="space-y-4 p-3.5 rounded-2xl bg-surface-container border border-outline-variant/20">
          <div className="space-y-2">
            <span className="text-xs font-bold text-on-surface flex items-center gap-1.5">
              <ImageIcon className="w-3.5 h-3.5 text-primary" />
              <span>{t("nfcStudio.photoSourceLabel")}</span>
            </span>
            <div className="grid grid-cols-2 gap-2">
              {(["profile", "custom"] as const).map((src) => (
                <button
                  key={src}
                  type="button"
                  onClick={() => onPatchDesign({ photoSource: src })}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                    design.photoSource === src
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
                  }`}
                >
                  {src === "profile" ? t("nfcStudio.photoSourceProfile") : t("nfcStudio.photoSourceCustom")}
                </button>
              ))}
            </div>

            {design.photoSource === "custom" && (
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <input
                  ref={fileRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/avif"
                  onChange={(e) => void handleFileChange(e)}
                  className="hidden"
                />
                <AppButton
                  type="button"
                  size="sm"
                  variant="outline"
                  isLoading={uploading}
                  onClick={() => fileRef.current?.click()}
                  leftIcon={<Upload className="w-3.5 h-3.5" />}
                >
                  {uploading ? t("nfcStudio.uploadingMedia") : t("nfcStudio.uploadMediaBtn")}
                </AppButton>
                {design.customPhotoUrl && (
                  <AppButton
                    type="button"
                    size="sm"
                    variant="ghost"
                    onClick={() => onPatchDesign({ customPhotoUrl: null, photoSource: "profile" })}
                    leftIcon={<Trash2 className="w-3.5 h-3.5" />}
                  >
                    {t("nfcStudio.clearMediaBtn")}
                  </AppButton>
                )}
              </div>
            )}
            {uploadError && <p className="text-[11px] text-error font-semibold">{uploadError}</p>}
          </div>

          <NfcPhotoStyleGrid design={design} onPatchDesign={onPatchDesign} />
        </div>
      )}
    </div>
  );
}
