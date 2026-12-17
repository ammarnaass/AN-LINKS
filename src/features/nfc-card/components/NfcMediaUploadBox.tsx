"use client";

import React, { useRef } from "react";
import { Upload, Trash2, ImageIcon } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton } from "@/shared/ui";
import {
  NfcCardConfigDTO,
  NfcDesignConfig,
  NfcPhotoFit,
  NfcPhotoPosition,
  NfcPhotoShape,
  NfcPhotoSize,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";
import { useNfcMediaUpload } from "../hooks/useNfcMediaUpload";

interface NfcMediaUploadBoxProps {
  card: NfcCardConfigDTO;
  design: NfcDesignConfig;
  onPatchCard: (patch: UpdateNfcCardInput) => void;
  onPatchDesign: (patch: PartialNfcDesignConfig) => void;
}

const SIZE_OPTIONS: NfcPhotoSize[] = ["sm", "md", "lg"];
const SHAPE_OPTIONS: NfcPhotoShape[] = ["circle", "rounded", "square"];
const FIT_OPTIONS: NfcPhotoFit[] = ["cover", "contain"];
const POSITION_OPTIONS: NfcPhotoPosition[] = ["auto", "start", "center", "end", "top"];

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

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-on-surface-variant block">
                {t("nfcStudio.photoSizeLabel")}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {SIZE_OPTIONS.map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    onClick={() => onPatchDesign({ photoSize: sz })}
                    className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      design.photoSize === sz
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
                    }`}
                  >
                    {t(`nfcStudio.sizes.${sz}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-on-surface-variant block">
                {t("nfcStudio.photoShapeLabel")}
              </span>
              <div className="grid grid-cols-3 gap-1.5">
                {SHAPE_OPTIONS.map((sh) => (
                  <button
                    key={sh}
                    type="button"
                    onClick={() => onPatchDesign({ photoShape: sh })}
                    className={`py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      design.photoShape === sh
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
                    }`}
                  >
                    {t(`nfcStudio.photoShapes.${sh}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-on-surface-variant block">
                {t("nfcStudio.photoFitLabel")}
              </span>
              <div className="grid grid-cols-2 gap-1.5">
                {FIT_OPTIONS.map((fit) => (
                  <button
                    key={fit}
                    type="button"
                    onClick={() => onPatchDesign({ photoFit: fit })}
                    className={`py-1.5 px-2 rounded-lg border text-[11px] font-bold cursor-pointer truncate ${
                      design.photoFit === fit
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
                    }`}
                  >
                    {t(`nfcStudio.photoFits.${fit}`)}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <span className="text-[11px] font-bold text-on-surface-variant block">
                {t("nfcStudio.photoPositionLabel")}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {POSITION_OPTIONS.map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => onPatchDesign({ photoPosition: pos })}
                    className={`px-2 py-1 rounded-lg border text-[11px] font-bold cursor-pointer ${
                      design.photoPosition === pos
                        ? "border-primary bg-primary/15 text-primary"
                        : "border-outline-variant/25 bg-surface-container-low text-on-surface-variant"
                    }`}
                  >
                    {t(`nfcStudio.photoPositions.${pos}`)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
