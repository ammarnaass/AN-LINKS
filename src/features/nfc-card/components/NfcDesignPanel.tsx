"use client";

import React, { useMemo, useState } from "react";
import { Palette, Sparkles, Type, QrCode, UserCheck } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppCard, AppInput } from "@/shared/ui";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import { NfcCardConfigDTO, PartialNfcDesignConfig, UpdateNfcCardInput } from "../types/nfc.types";
import { mergeNfcDesignConfig, resolveNfcDesignConfig } from "../utils/nfc-design-config.schema";
import { NfcAccordionSection } from "./NfcAccordionSection";
import { NfcMaterialShapeControls } from "./NfcMaterialShapeControls";
import { NfcMediaUploadBox } from "./NfcMediaUploadBox";
import { NfcSurfaceColorsBox } from "./NfcSurfaceColorsBox";
import { NfcTypographyLayoutBox } from "./NfcTypographyLayoutBox";
import { NfcBackCustomizationBox } from "./NfcBackCustomizationBox";

interface NfcDesignPanelProps {
  card: NfcCardConfigDTO;
  onPatch: (patch: UpdateNfcCardInput) => void;
  productConfig?: NfcProductConfig | null;
}

type DesignSectionKey = "identity" | "surface" | "typography" | "back";

export function NfcDesignPanel({ card, onPatch, productConfig }: NfcDesignPanelProps) {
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

      <NfcAccordionSection
        title={t("nfcStudio.designSections.identity")}
        icon={UserCheck}
        isOpen={openSections.identity}
        onToggle={() => toggleSection("identity")}
        contentClassName="px-4 pb-4 space-y-4 border-t border-outline-variant/15 pt-3"
      >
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
      </NfcAccordionSection>

      <NfcAccordionSection
        title={t("nfcStudio.designSections.surface")}
        icon={Sparkles}
        isOpen={openSections.surface}
        onToggle={() => toggleSection("surface")}
        contentClassName="px-4 pb-4 space-y-5 border-t border-outline-variant/15 pt-3"
      >
        <NfcMaterialShapeControls card={card} onPatch={onPatch} productConfig={productConfig} />
        <NfcSurfaceColorsBox
          card={card}
          design={design}
          onPatchCard={onPatch}
          onPatchDesign={handlePatchDesign}
        />
      </NfcAccordionSection>

      <NfcAccordionSection
        title={t("nfcStudio.designSections.typography")}
        icon={Type}
        isOpen={openSections.typography}
        onToggle={() => toggleSection("typography")}
      >
        <NfcTypographyLayoutBox
          design={design}
          showNfcIcon={card.showNfcIcon}
          onPatchCard={onPatch}
          onPatchDesign={handlePatchDesign}
        />
      </NfcAccordionSection>

      <NfcAccordionSection
        title={t("nfcStudio.designSections.back")}
        icon={QrCode}
        isOpen={openSections.back}
        onToggle={() => toggleSection("back")}
      >
        <NfcBackCustomizationBox
          card={card}
          design={design}
          onPatchCard={onPatch}
          onPatchDesign={handlePatchDesign}
        />
      </NfcAccordionSection>
    </AppCard>
  );
}
