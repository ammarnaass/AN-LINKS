"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type {
  NfcDesignConfig,
  NfcPhotoFit,
  NfcPhotoPosition,
  NfcPhotoShape,
  NfcPhotoSize,
  PartialNfcDesignConfig,
} from "../types/nfc.types";

const SIZE_OPTIONS: NfcPhotoSize[] = ["sm", "md", "lg"];
const SHAPE_OPTIONS: NfcPhotoShape[] = ["circle", "rounded", "square"];
const FIT_OPTIONS: NfcPhotoFit[] = ["cover", "contain"];
const POSITION_OPTIONS: NfcPhotoPosition[] = ["auto", "start", "center", "end", "top"];

interface NfcPhotoStyleGridProps {
  design: NfcDesignConfig;
  onPatchDesign: (patch: PartialNfcDesignConfig) => void;
}

/** Size, shape, fit, and alignment button selectors for NFC card avatar photos. */
export function NfcPhotoStyleGrid({ design, onPatchDesign }: NfcPhotoStyleGridProps) {
  const { t } = useTranslation();

  return (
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
  );
}
