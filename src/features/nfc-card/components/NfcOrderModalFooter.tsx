"use client";

import React from "react";
import { AlertCircle, ArrowLeft, ArrowRight, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";

interface NfcOrderModalFooterProps {
  step: 1 | 2;
  error: string | null;
  isLoading: boolean;
  isQuoting: boolean;
  onBack: () => void;
}

export function NfcOrderModalFooter({
  step,
  error,
  isLoading,
  isQuoting,
  onBack,
}: NfcOrderModalFooterProps) {
  const { locale, direction, t } = useTranslation();
  const l = (ar: string, en: string, fr: string) =>
    locale === "en" ? en : locale === "fr" ? fr : ar;

  return (
    <div className="sticky bottom-0 -mx-5 sm:-mx-6 px-5 sm:px-6 py-4 bg-surface-container/95 backdrop-blur border-t border-outline-variant/20 space-y-2">
      {error && (
        <div className="p-2 rounded-lg bg-error/15 border border-error/30 text-error text-[11px] font-semibold flex items-center gap-1.5">
          <AlertCircle className="w-3.5 h-3.5 shrink-0" />
          <span>{error}</span>
        </div>
      )}
      <div className="flex gap-2">
        {step === 2 && (
          <button
            type="button"
            onClick={onBack}
            className="px-4 py-2.5 rounded-xl border border-outline-variant/30 bg-surface-container-high text-xs font-bold text-on-surface flex items-center gap-1 cursor-pointer"
          >
            {direction === "rtl" ? <ArrowRight className="w-3.5 h-3.5" /> : <ArrowLeft className="w-3.5 h-3.5" />}
            <span>{l("رجوع", "Back", "Retour")}</span>
          </button>
        )}
        <button
          type="submit"
          disabled={isLoading || isQuoting}
          className="flex-1 py-2.5 rounded-xl bg-primary text-on-primary font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-50"
        >
          {isLoading || isQuoting ? (
            <Loader2 className="w-4 h-4 animate-spin" />
          ) : step === 1 ? (
            <span>{l("متابعة إلى بيانات الشحن", "Continue to Shipping", "Continuer vers la livraison")}</span>
          ) : (
            <span>{t("portals.nfcModal.submitBtn")}</span>
          )}
        </button>
      </div>
    </div>
  );
}
