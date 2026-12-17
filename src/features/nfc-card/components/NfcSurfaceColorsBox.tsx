"use client";

import React, { useState } from "react";
import { RotateCcw } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  NfcCardConfigDTO,
  NfcDesignConfig,
  NfcSurfaceFillMode,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";
import { NfcPatternAndVisibility } from "./NfcPatternAndVisibility";

const BG_SWATCHES = ["#111827", "#0f172a", "#1e1b4b", "#064e3b", "#4c0519", "#ffffff"];
const TEXT_SWATCHES = ["#ffffff", "#e2e8f0", "#fde68a", "#0f172a"];
const ANGLE_OPTIONS = [0, 45, 90, 135, 180];

interface NfcSurfaceColorsBoxProps {
  card: NfcCardConfigDTO;
  design: NfcDesignConfig;
  onPatchCard: (patch: UpdateNfcCardInput) => void;
  onPatchDesign: (patch: PartialNfcDesignConfig) => void;
}

export function NfcSurfaceColorsBox({
  card,
  design,
  onPatchCard,
  onPatchDesign,
}: NfcSurfaceColorsBoxProps) {
  const { t } = useTranslation();
  const [faceTab, setFaceTab] = useState<"front" | "back">("front");

  const activeFill = faceTab === "front" ? design.frontBg : design.backBg;
  const activeTextColor = faceTab === "front" ? design.frontTextColor : design.backTextColor;

  const patchFill = (patch: Partial<typeof activeFill>) => {
    const next = { ...activeFill, ...patch };
    if (faceTab === "front") {
      onPatchDesign({ frontBg: next });
      if (next.mode === "solid" && patch.color1) {
        onPatchCard({ customBgColor: patch.color1 });
      }
    } else {
      onPatchDesign({ backBg: next });
    }
  };

  const patchText = (color: string | null) => {
    if (faceTab === "front") {
      onPatchDesign({ frontTextColor: color });
      if (color) onPatchCard({ customTextColor: color });
    } else {
      onPatchDesign({ backTextColor: color });
    }
  };

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-surface-container border border-outline-variant/25 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/25 text-xs font-bold">
            {(["front", "back"] as const).map((face) => (
              <button
                key={face}
                type="button"
                onClick={() => setFaceTab(face)}
                className={`px-3 py-1 rounded-lg transition cursor-pointer ${
                  faceTab === face ? "bg-primary text-on-primary shadow-xs" : "text-on-surface-variant"
                }`}
              >
                {face === "front" ? t("nfcStudio.surfaceFaceFront") : t("nfcStudio.surfaceFaceBack")}
              </button>
            ))}
          </div>

          <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/25 text-[11px] font-bold">
            {(["preset", "solid", "gradient"] as NfcSurfaceFillMode[]).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => patchFill({ mode })}
                className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
                  activeFill.mode === mode
                    ? "bg-primary/20 text-primary"
                    : "text-on-surface-variant hover:text-on-surface"
                }`}
              >
                {t(`nfcStudio.fillModes.${mode}`)}
              </button>
            ))}
          </div>
        </div>

        {activeFill.mode !== "preset" && (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
            <div className="space-y-2">
              <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.fillColor1Label")}</span>
              <div className="flex flex-wrap items-center gap-2">
                {BG_SWATCHES.map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    aria-label={t("nfcStudio.customBgPickAria", { hex })}
                    onClick={() => patchFill({ color1: hex })}
                    className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                      activeFill.color1.toLowerCase() === hex.toLowerCase()
                        ? "border-primary scale-110"
                        : "border-outline-variant/40"
                    }`}
                    style={{ backgroundColor: hex }}
                  />
                ))}
                <input
                  type="color"
                  value={activeFill.color1}
                  onChange={(e) => patchFill({ color1: e.target.value })}
                  aria-label={t("nfcStudio.customBgInputAria")}
                  className="w-7 h-6 rounded cursor-pointer bg-transparent border-0"
                />
              </div>
            </div>

            {activeFill.mode === "gradient" && (
              <div className="space-y-2">
                <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.fillColor2Label")}</span>
                <div className="flex flex-wrap items-center gap-2">
                  {BG_SWATCHES.map((hex) => (
                    <button
                      key={hex}
                      type="button"
                      onClick={() => patchFill({ color2: hex })}
                      className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                        activeFill.color2.toLowerCase() === hex.toLowerCase()
                          ? "border-primary scale-110"
                          : "border-outline-variant/40"
                      }`}
                      style={{ backgroundColor: hex }}
                    />
                  ))}
                  <input
                    type="color"
                    value={activeFill.color2}
                    onChange={(e) => patchFill({ color2: e.target.value })}
                    className="w-7 h-6 rounded cursor-pointer bg-transparent border-0"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-1 pt-1">
                  <span className="text-[11px] text-on-surface-variant me-1">
                    {t("nfcStudio.gradientAngleLabel")}:
                  </span>
                  {ANGLE_OPTIONS.map((deg) => (
                    <button
                      key={deg}
                      type="button"
                      onClick={() => patchFill({ angle: deg })}
                      className={`px-2 py-0.5 rounded border text-[10px] font-mono cursor-pointer ${
                        activeFill.angle === deg
                          ? "border-primary bg-primary/15 text-primary font-bold"
                          : "border-outline-variant/25 text-on-surface-variant"
                      }`}
                    >
                      {deg}°
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-outline-variant/20">
          <div className="space-y-1.5">
            <span className="text-xs font-bold text-on-surface block">{t("nfcStudio.faceTextColorLabel")}</span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => patchText(null)}
                className={`inline-flex items-center gap-1 px-2 py-1 rounded-lg border text-[11px] font-semibold cursor-pointer ${
                  activeTextColor === null
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 text-on-surface-variant"
                }`}
              >
                <RotateCcw className="w-3 h-3" />
                <span>{t("nfcStudio.resetToPresetText")}</span>
              </button>
              {TEXT_SWATCHES.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  aria-label={t("nfcStudio.customTextPickAria", { hex })}
                  onClick={() => patchText(hex)}
                  className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                    activeTextColor?.toLowerCase() === hex.toLowerCase()
                      ? "border-primary scale-110"
                      : "border-outline-variant/40"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
              <input
                type="color"
                value={activeTextColor || card.customTextColor || "#ffffff"}
                onChange={(e) => patchText(e.target.value)}
                aria-label={t("nfcStudio.customTextInputAria")}
                className="w-7 h-6 rounded cursor-pointer bg-transparent border-0"
              />
            </div>
          </div>
        </div>
      </div>

      <NfcPatternAndVisibility
        card={card}
        design={design}
        onPatchCard={onPatchCard}
        onPatchDesign={onPatchDesign}
      />
    </div>
  );
}
