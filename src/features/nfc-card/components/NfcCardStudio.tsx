"use client";

import React, { useState } from "react";
import { Palette, SlidersHorizontal, QrCode, Save, Check, AlertCircle, Printer } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AppButton } from "@/shared/ui";
import type { NfcProductConfig } from "@/shared/types/nfc-product-config.types";
import { NfcCardConfigDTO } from "../types/nfc.types";
import { useNfcCardStudio } from "../hooks/useNfcCardStudio";
import { NfcCardPreview } from "./NfcCardPreview";
import { NfcDesignPanel } from "./NfcDesignPanel";
import { NfcSettingsPanel } from "./NfcSettingsPanel";
import { BarcodeAndQrPanel } from "./BarcodeAndQrPanel";
import { NfcPrintModal } from "./NfcPrintModal";

type StudioTab = "design" | "settings" | "barcode";

interface NfcCardStudioProps {
  productConfig?: NfcProductConfig | null;
  headerActionSlot?: React.ReactNode;
  mobileBottomSlot?: React.ReactNode;
  onCardLoaded?: (card: NfcCardConfigDTO) => void;
  onLiveQrChange?: (qrSvg: string) => void;
  onDirtyChange?: (dirty: boolean) => void;
  registerSaveHandler?: (fn: () => Promise<boolean>) => void;
}

export function NfcCardStudio({
  productConfig,
  headerActionSlot,
  mobileBottomSlot,
  onCardLoaded,
  onLiveQrChange,
  onDirtyChange,
  registerSaveHandler,
}: NfcCardStudioProps = {}) {
  const { t, direction } = useTranslation();
  const [activeTab, setActiveTab] = useState<StudioTab>("design");
  const [isPrintModalOpen, setIsPrintModalOpen] = useState(false);

  const {
    card,
    isLoading,
    isSaving,
    isSaved,
    isDirty,
    errorMsg,
    liveQrSvg,
    liveQrPng,
    handlePatch,
    handleSave,
  } = useNfcCardStudio({ onCardLoaded, onLiveQrChange, onDirtyChange, registerSaveHandler });

  if (isLoading) {
    return (
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 animate-pulse">
        <div className="xl:col-span-7 h-96 rounded-3xl bg-surface-container-low" />
        <div className="xl:col-span-5 h-72 rounded-3xl bg-surface-container-low" />
      </div>
    );
  }

  if (!card) {
    return (
      <div className="p-6 rounded-2xl bg-error-container/20 border border-error/30 text-error text-sm">
        {errorMsg || t("nfcStudio.studioLoadError")}
      </div>
    );
  }

  const tabs: { key: StudioTab; label: string; icon: React.ReactNode }[] = [
    { key: "design", label: t("nfcStudio.tabDesign"), icon: <Palette className="w-4 h-4" /> },
    { key: "settings", label: t("nfcStudio.tabSettings"), icon: <SlidersHorizontal className="w-4 h-4" /> },
    { key: "barcode", label: t("nfcStudio.tabBarcode"), icon: <QrCode className="w-4 h-4" /> },
  ];

  return (
    <div dir={direction} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 print:hidden">
        <div>
          <h2 className="text-xl font-black text-on-surface">{t("nfcStudio.studioTitle")}</h2>
          <p className="text-xs text-on-surface-variant mt-1">{t("nfcStudio.studioSubtitle")}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {headerActionSlot}

          <AppButton
            type="button"
            variant="outline"
            size="md"
            onClick={() => setIsPrintModalOpen(true)}
            leftIcon={<Printer className="w-4 h-4" />}
          >
            {t("nfcStudio.printAndExport")}
          </AppButton>

          <AppButton
            type="button"
            variant="primary"
            size="md"
            isLoading={isSaving}
            onClick={() => void handleSave()}
            leftIcon={isSaved ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          >
            {isSaved ? t("nfcStudio.saved") : isDirty ? t("nfcStudio.saveDirty") : t("nfcStudio.saveCard")}
          </AppButton>
        </div>
      </div>

      {errorMsg && (
        <div className="p-3.5 rounded-2xl bg-error-container/20 border border-error/30 text-error text-xs flex items-center gap-2 print:hidden">
          <AlertCircle className="w-4 h-4 shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        <div className="xl:col-span-7 space-y-5 print:hidden">
          <div className="flex flex-wrap gap-2 p-1.5 rounded-2xl bg-surface-container-low border border-outline-variant/25">
            {tabs.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`flex-1 min-w-[140px] py-2.5 px-3 rounded-xl text-xs font-bold flex items-center justify-center gap-2 transition cursor-pointer ${
                  activeTab === t.key
                    ? "bg-primary text-on-primary shadow-sm"
                    : "text-on-surface-variant hover:text-on-surface hover:bg-surface-container"
                }`}
              >
                {t.icon}
                <span>{t.label}</span>
              </button>
            ))}
          </div>

          {activeTab === "design" && (
            <NfcDesignPanel card={card} onPatch={handlePatch} productConfig={productConfig} />
          )}
          {activeTab === "settings" && <NfcSettingsPanel card={card} onPatch={handlePatch} />}
          {activeTab === "barcode" && (
            <BarcodeAndQrPanel
              card={card}
              liveQrSvg={liveQrSvg}
              liveQrPng={liveQrPng}
              onPatch={handlePatch}
            />
          )}
        </div>

        <div className="xl:col-span-5 xl:sticky xl:top-24 space-y-4">
          <NfcCardPreview card={card} liveQrSvg={liveQrSvg} />
          {mobileBottomSlot && <div className="xl:hidden">{mobileBottomSlot}</div>}
        </div>
      </div>

      <NfcPrintModal
        card={card}
        liveQrSvg={liveQrSvg}
        isOpen={isPrintModalOpen}
        onClose={() => setIsPrintModalOpen(false)}
        isDirty={isDirty}
      />
    </div>
  );
}
