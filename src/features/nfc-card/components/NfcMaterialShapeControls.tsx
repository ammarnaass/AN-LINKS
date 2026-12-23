"use client";

import React from "react";
import { Layout, Shapes } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import {
  NFC_CARD_MATERIALS,
  NFC_CARD_SHAPES,
  NfcCardConfigDTO,
  UpdateNfcCardInput,
} from "../types/nfc.types";

interface NfcMaterialShapeControlsProps {
  card: NfcCardConfigDTO;
  onPatch: (patch: UpdateNfcCardInput) => void;
}

export function NfcMaterialShapeControls({ card, onPatch }: NfcMaterialShapeControlsProps) {
  const { t } = useTranslation();

  return (
    <>
      <div className="space-y-2.5">
        <label className="text-xs font-bold text-on-surface block">{t("nfcStudio.materialLabel")}</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {NFC_CARD_MATERIALS.map((mat) => {
            const active = card.material === mat.key;
            return (
              <button
                key={mat.key}
                type="button"
                onClick={() => onPatch({ material: mat.key })}
                className={`p-3 rounded-xl border text-start flex items-center gap-2.5 transition cursor-pointer ${
                  active
                    ? "border-primary bg-primary/10 text-on-surface shadow-sm"
                    : "border-outline-variant/25 bg-surface-container hover:border-outline-variant/50 text-on-surface-variant"
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full border border-white/20 shrink-0"
                  style={{ background: mat.previewSwatch }}
                />
                <span className="text-xs font-semibold truncate">{t(`nfcStudio.materials.${mat.key}`)}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2">
          <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
            <Shapes className="w-3.5 h-3.5 text-primary" />
            <span>{t("nfcStudio.shapeLabel")}</span>
          </label>
          <div className="grid grid-cols-3 gap-2">
            {NFC_CARD_SHAPES.map((item) => (
              <button
                key={item.key}
                type="button"
                onClick={() => onPatch({ cardShape: item.key })}
                className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition cursor-pointer ${
                  card.cardShape === item.key
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {t(`nfcStudio.shapes.${item.key}`)}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
            <Layout className="w-3.5 h-3.5 text-primary" />
            <span>{t("nfcStudio.orientationLabel")}</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(["horizontal", "vertical"] as const).map((orient) => (
              <button
                key={orient}
                type="button"
                onClick={() => onPatch({ orientation: orient })}
                className={`py-2 px-3 rounded-xl border text-xs font-bold transition cursor-pointer ${
                  card.orientation === orient
                    ? "border-primary bg-primary/15 text-primary"
                    : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                }`}
              >
                {orient === "horizontal" ? t("nfcStudio.orientHorizontal") : t("nfcStudio.orientVertical")}
              </button>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
