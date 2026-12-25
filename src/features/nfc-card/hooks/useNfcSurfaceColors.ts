"use client";

import { useState } from "react";
import type {
  NfcDesignConfig,
  NfcSurfaceFill,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";

interface UseNfcSurfaceColorsParams {
  design: NfcDesignConfig;
  onPatchCard: (patch: UpdateNfcCardInput) => void;
  onPatchDesign: (patch: PartialNfcDesignConfig) => void;
}

/** Manages active face selection and fill/text color patching for the NFC surface editor. */
export function useNfcSurfaceColors({
  design,
  onPatchCard,
  onPatchDesign,
}: UseNfcSurfaceColorsParams) {
  const [faceTab, setFaceTab] = useState<"front" | "back">("front");

  const activeFill = faceTab === "front" ? design.frontBg : design.backBg;
  const activeTextColor = faceTab === "front" ? design.frontTextColor : design.backTextColor;

  const patchFill = (patch: Partial<NfcSurfaceFill>) => {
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

  return {
    faceTab,
    setFaceTab,
    activeFill,
    activeTextColor,
    patchFill,
    patchText,
  };
}
