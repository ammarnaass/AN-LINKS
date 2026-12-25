"use client";

import React from "react";
import {
  NfcCardConfigDTO,
  NfcDesignConfig,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";
import { useNfcSurfaceColors } from "../hooks/useNfcSurfaceColors";
import { NfcPatternAndVisibility } from "./NfcPatternAndVisibility";
import { NfcSurfaceFaceModeTabs } from "./NfcSurfaceFaceModeTabs";
import { NfcSurfaceFillEditor } from "./NfcSurfaceFillEditor";
import { NfcSurfaceTextColorEditor } from "./NfcSurfaceTextColorEditor";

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
  const {
    faceTab,
    setFaceTab,
    activeFill,
    activeTextColor,
    patchFill,
    patchText,
  } = useNfcSurfaceColors({ design, onPatchCard, onPatchDesign });

  return (
    <div className="space-y-4">
      <div className="p-3.5 rounded-2xl bg-surface-container border border-outline-variant/25 space-y-4">
        <NfcSurfaceFaceModeTabs
          faceTab={faceTab}
          onSelectFace={setFaceTab}
          mode={activeFill.mode}
          onSelectMode={(mode) => patchFill({ mode })}
        />

        {activeFill.mode !== "preset" && (
          <NfcSurfaceFillEditor activeFill={activeFill} patchFill={patchFill} />
        )}

        <NfcSurfaceTextColorEditor
          activeTextColor={activeTextColor}
          cardTextColor={card.customTextColor}
          patchText={patchText}
        />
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
