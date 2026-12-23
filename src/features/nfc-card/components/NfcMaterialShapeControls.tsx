"use client";

import React from "react";
import { Layout, Shapes } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import {
  NFC_CARD_MATERIALS,
  NFC_CARD_SHAPES,
  NfcCardConfigDTO,
  UpdateNfcCardInput,
} from "../types/nfc.types";

interface NfcMaterialShapeControlsProps {
  card: NfcCardConfigDTO;
  onPatch: (patch: UpdateNfcCardInput) => void;
  productConfig?: NfcProductConfig | null;
}

export function NfcMaterialShapeControls({ card, onPatch, productConfig }: NfcMaterialShapeControlsProps) {
  const { locale, t } = useTranslation();
  const unavailableTxt = locale === "en" ? "Unavailable" : locale === "fr" ? "Indisponible" : "غير متاح";

  return (
    <>
      <div className="space-y-2.5">
        <label className="text-xs font-bold text-on-surface block">{t("nfcStudio.materialLabel")}</label>
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
          {NFC_CARD_MATERIALS.map((mat) => {
            const active = card.material === mat.key;
            const cfgMat = productConfig?.materials.find((m) => m.key === mat.key);
            const isDisabled = Boolean(cfgMat && !cfgMat.isEnabled);
            const label = cfgMat
              ? (locale === "ar" ? cfgMat.labelAr : locale === "fr" ? cfgMat.labelFr : cfgMat.labelEn)
              : t(`nfcStudio.materials.${mat.key}`);
            return (
              <button
                key={mat.key}
                type="button"
                disabled={isDisabled && !active}
                onClick={() => { if (!isDisabled) onPatch({ material: mat.key }); }}
                className={`p-3 rounded-xl border text-start flex items-center gap-2.5 transition ${
                  isDisabled && !active ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                } ${
                  active
                    ? "border-primary bg-primary/10 text-on-surface shadow-sm"
                    : "border-outline-variant/25 bg-surface-container hover:border-outline-variant/50 text-on-surface-variant"
                }`}
              >
                <span
                  className="w-5 h-5 rounded-full border border-white/20 shrink-0"
                  style={{ background: mat.previewSwatch }}
                />
                <span className="text-xs font-semibold truncate">{label}</span>
                {isDisabled && <span className="ms-auto text-[9px] text-error shrink-0">{unavailableTxt}</span>}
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
            {NFC_CARD_SHAPES.map((item) => {
              const disallowed = Boolean(productConfig && !productConfig.allowedShapes.includes(item.key));
              const active = card.cardShape === item.key;
              return (
                <button
                  key={item.key}
                  type="button"
                  disabled={disallowed && !active}
                  onClick={() => { if (!disallowed) onPatch({ cardShape: item.key }); }}
                  className={`py-2 px-2 rounded-xl border text-[11px] font-bold transition ${
                    disallowed && !active ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                  } ${
                    active
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {t(`nfcStudio.shapes.${item.key}`)}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-xs font-bold text-on-surface flex items-center gap-1.5">
            <Layout className="w-3.5 h-3.5 text-primary" />
            <span>{t("nfcStudio.orientationLabel")}</span>
          </label>
          <div className="grid grid-cols-2 gap-2">
            {(["horizontal", "vertical"] as const).map((orient) => {
              const disallowed = Boolean(productConfig && !productConfig.allowedOrientations.includes(orient));
              const active = card.orientation === orient;
              return (
                <button
                  key={orient}
                  type="button"
                  disabled={disallowed && !active}
                  onClick={() => { if (!disallowed) onPatch({ orientation: orient }); }}
                  className={`py-2 px-3 rounded-xl border text-xs font-bold transition ${
                    disallowed && !active ? "opacity-45 cursor-not-allowed" : "cursor-pointer"
                  } ${
                    active
                      ? "border-primary bg-primary/15 text-primary"
                      : "border-outline-variant/25 bg-surface-container text-on-surface-variant"
                  }`}
                >
                  {orient === "horizontal" ? t("nfcStudio.orientHorizontal") : t("nfcStudio.orientVertical")}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
}
