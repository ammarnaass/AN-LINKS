"use client";

import React from "react";
import { useTranslation } from "@/shared/i18n";
import type { NfcSurfaceFillMode } from "../types/nfc.types";

interface NfcSurfaceFaceModeTabsProps {
  faceTab: "front" | "back";
  onSelectFace: (face: "front" | "back") => void;
  mode: NfcSurfaceFillMode;
  onSelectMode: (mode: NfcSurfaceFillMode) => void;
}

export function NfcSurfaceFaceModeTabs({
  faceTab,
  onSelectFace,
  mode,
  onSelectMode,
}: NfcSurfaceFaceModeTabsProps) {
  const { t } = useTranslation();

  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/25 text-xs font-bold">
        {(["front", "back"] as const).map((face) => (
          <button
            key={face}
            type="button"
            onClick={() => onSelectFace(face)}
            className={`px-3 py-1 rounded-lg transition cursor-pointer ${
              faceTab === face ? "bg-primary text-on-primary shadow-xs" : "text-on-surface-variant"
            }`}
          >
            {face === "front" ? t("nfcStudio.surfaceFaceFront") : t("nfcStudio.surfaceFaceBack")}
          </button>
        ))}
      </div>

      <div className="inline-flex p-1 rounded-xl bg-surface-container-low border border-outline-variant/25 text-[11px] font-bold">
        {(["preset", "solid", "gradient"] as NfcSurfaceFillMode[]).map((fillMode) => (
          <button
            key={fillMode}
            type="button"
            onClick={() => onSelectMode(fillMode)}
            className={`px-2.5 py-1 rounded-lg transition cursor-pointer ${
              mode === fillMode
                ? "bg-primary/20 text-primary"
                : "text-on-surface-variant hover:text-on-surface"
            }`}
          >
            {t(`nfcStudio.fillModes.${fillMode}`)}
          </button>
        ))}
      </div>
    </div>
  );
}
