"use client";

import React, { useMemo, useState } from "react";
import { Palette, Layout, Sparkles, Shapes, ChevronDown, Type, QrCode, UserCheck } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppCard, AppInput } from "@/shared/ui";
import {
  NFC_CARD_MATERIALS,
  NFC_CARD_SHAPES,
  NfcCardConfigDTO,
  PartialNfcDesignConfig,
  UpdateNfcCardInput,
} from "../types/nfc.types";
import { mergeNfcDesignConfig, resolveNfcDesignConfig } from "../utils/nfc-design-config.schema";
import { NfcMediaUploadBox } from "./NfcMediaUploadBox";
import { NfcSurfaceColorsBox } from "./NfcSurfaceColorsBox";
import { NfcTypographyLayoutBox } from "./NfcTypographyLayoutBox";
import { NfcBackCustomizationBox } from "./NfcBackCustomizationBox";

interface NfcDesignPanelProps {
  card: NfcCardConfigDTO;
  onPatch: (patch: UpdateNfcCardInput) => void;
}

type DesignSectionKey = "identity" | "surface" | "typography" | "back";

export function NfcDesignPanel({ card, onPatch }: NfcDesignPanelProps) {
  const { t } = useTranslation();
  const [openSections, setOpenSections] = useState<Record<DesignSectionKey, boolean>>({
    identity: true,
    surface: true,
    typography: false,
    back: false,
  });

  const design = useMemo(() => resolveNfcDesignConfig(card.designConfig, card), [card]);

  const handlePatchDesign = (patch: PartialNfcDesignConfig) => {
    onPatch({
      designConfig: mergeNfcDesignConfig(card.designConfig, patch, card),
    });
  };

  const toggleSection = (key: DesignSectionKey) =>
    setOpenSections((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <AppCard className="p-5 sm:p-6 bg-surface-container-low border-outline-variant/25 space-y-5">
      <div className="flex items-center gap-2.5">
        <Palette className="w-4 h-4 text-primary" />
        <h3 className="text-sm font-bold text-on-surface">{t("nfcStudio.designTitle")}</h3>
      </div>

      {/* Section 1: Identity & Media */}
      <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest/40 overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection("identity")}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-on-surface cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <UserCheck className="w-4 h-4 text-primary" />
            <span>{t("nfcStudio.designSections.identity")}</span>
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${openSections.identity ? "rotate-180" : ""}`} />
        </button>
        {openSections.identity && (
          <div className="px-4 pb-4 space-y-4 border-t border-outline-variant/15 pt-3">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <AppInput
                label={t("nfcStudio.cardNameLabel")}
                value={card.cardTitle}
                onChange={(e) => onPatch({ cardTitle: e.target.value })}
                placeholder={t("nfcStudio.cardNamePlaceholder")}
              />
              <AppInput
                label={t("nfcStudio.cardSubtitleLabel")}
                value={card.cardSubtitle}
                onChange={(e) => onPatch({ cardSubtitle: e.target.value })}
                placeholder={t("nfcStudio.cardSubtitlePlaceholder")}
              />
            </div>
            <NfcMediaUploadBox
              card={card}
              design={design}
              onPatchCard={onPatch}
              onPatchDesign={handlePatchDesign}
            />
          </div>
        )}
      </div>

      {/* Section 2: Surface, Presets, Gradients & Shape */}
      <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest/40 overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection("surface")}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-on-surface cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-primary" />
            <span>{t("nfcStudio.designSections.surface")}</span>
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${openSections.surface ? "rotate-180" : ""}`} />
        </button>
        {openSections.surface && (
          <div className="px-4 pb-4 space-y-5 border-t border-outline-variant/15 pt-3">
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

            <NfcSurfaceColorsBox
              card={card}
              design={design}
              onPatchCard={onPatch}
              onPatchDesign={handlePatchDesign}
            />
          </div>
        )}
      </div>

      {/* Section 3: Typography, Alignment & Branding */}
      <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest/40 overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection("typography")}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-on-surface cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <Type className="w-4 h-4 text-primary" />
            <span>{t("nfcStudio.designSections.typography")}</span>
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${openSections.typography ? "rotate-180" : ""}`} />
        </button>
        {openSections.typography && (
          <div className="px-4 pb-4 border-t border-outline-variant/15 pt-3">
            <NfcTypographyLayoutBox
              design={design}
              showNfcIcon={card.showNfcIcon}
              onPatchCard={onPatch}
              onPatchDesign={handlePatchDesign}
            />
          </div>
        )}
      </div>

      {/* Section 4: Back Face & QR */}
      <div className="rounded-2xl border border-outline-variant/20 bg-surface-container-lowest/40 overflow-hidden">
        <button
          type="button"
          onClick={() => toggleSection("back")}
          className="w-full px-4 py-3 flex items-center justify-between text-xs font-bold text-on-surface cursor-pointer"
        >
          <span className="flex items-center gap-2">
            <QrCode className="w-4 h-4 text-primary" />
            <span>{t("nfcStudio.designSections.back")}</span>
          </span>
          <ChevronDown className={`w-4 h-4 transition-transform ${openSections.back ? "rotate-180" : ""}`} />
        </button>
        {openSections.back && (
          <div className="px-4 pb-4 border-t border-outline-variant/15 pt-3">
            <NfcBackCustomizationBox
              card={card}
              design={design}
              onPatchCard={onPatch}
              onPatchDesign={handlePatchDesign}
            />
          </div>
        )}
      </div>
    </AppCard>
  );
}
