"use client";

import React, { useState, useEffect } from "react";
import type { LocalizedFeaturesJson } from "@/shared/types/subscription.types";
import { AdminCurrencyItem, AdminSubscriptionPlanItem, UpsertPlanInput } from "../../../types/admin.types";
import { AppButton, useEscapeKey } from "@/shared/ui";
import { getFontClass, useTranslation } from "@/shared/i18n";
import { X, Layers, Save, Check, AlertCircle } from "lucide-react";
import { PlanGeneralFields, PlanGeneralData, INITIAL_PLAN_GENERAL } from "./plans/PlanGeneralFields";
import { PlanFeaturesEditor } from "./plans/PlanFeaturesEditor";
import {
  PlanPricingMatrix,
  PricesMatrixState,
  DEFAULT_PLAN_PRICES,
  extractPlanPrices,
  formatPricesState,
} from "./plans/PlanPricingMatrix";

export interface PlanEditorModalProps {
  isOpen: boolean;
  plan?: AdminSubscriptionPlanItem | null;
  currencies?: AdminCurrencyItem[];
  onClose: () => void;
  onSave: (input: UpsertPlanInput) => Promise<boolean>;
  isSaving?: boolean;
}

export function PlanEditorModal({
  isOpen, plan, currencies = [], onClose, onSave, isSaving = false,
}: PlanEditorModalProps) {
  const { t, locale, direction } = useTranslation();
  const isAr = locale === "ar";
  const isEditing = Boolean(plan && plan.id);
  const [general, setGeneral] = useState<PlanGeneralData>(INITIAL_PLAN_GENERAL);
  const [features, setFeatures] = useState<LocalizedFeaturesJson>({ ar: [], en: [] });
  const [pricesState, setPricesState] = useState<PricesMatrixState>(DEFAULT_PLAN_PRICES);
  const [statusMessage, setStatusMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    if (plan) {
      setGeneral({
        slug: plan.slug || "",
        nameAr: plan.nameAr || "",
        nameEn: plan.nameEn || "",
        descriptionAr: plan.descriptionAr || "",
        descriptionEn: plan.descriptionEn || "",
        badgeAr: plan.badgeAr || "",
        badgeEn: plan.badgeEn || "",
        isPopular: Boolean(plan.isPopular),
        sortOrder: plan.sortOrder ?? 0,
        isActive: plan.isActive ?? true,
      });
      setFeatures(plan.featuresJson || { ar: [], en: [] });
      setPricesState(extractPlanPrices(plan.prices));
    } else {
      setGeneral(INITIAL_PLAN_GENERAL);
      setFeatures({ ar: [], en: [] });
      setPricesState({ USD: { monthly: 0, yearly: 0, overrideEnabled: true } });
    }
    setStatusMessage(null);
  }, [plan, isOpen]);

  useEscapeKey(isOpen && !isSaving, onClose);
  if (!isOpen) return null;

  const isFreePlan = general.slug.trim().toLowerCase() === "free";
  const displayName = isAr
    ? (general.nameAr || plan?.nameAr || "")
    : (general.nameEn || plan?.nameEn || general.nameAr || "");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMessage(null);
    const cleanSlug = general.slug.trim().toLowerCase();
    if (!cleanSlug || !general.nameAr.trim()) {
      setStatusMessage({ type: "error", text: t("admin.financials.plans.errRequired") });
      return;
    }
    if (!isFreePlan && ((pricesState.USD?.monthly ?? 0) <= 0 || (pricesState.USD?.yearly ?? 0) <= 0)) {
      setStatusMessage({
        type: "error",
        text: isAr
          ? "السعر الشهري والسنوي بعملة USD يجب أن يكون أكبر من الصفر للباقات المدفوعة."
          : "Monthly and yearly USD prices must be greater than zero for paid plans.",
      });
      return;
    }

    const success = await onSave({
      id: plan?.id,
      slug: cleanSlug,
      nameAr: general.nameAr.trim(),
      nameEn: general.nameEn.trim() || cleanSlug,
      descriptionAr: general.descriptionAr.trim(),
      descriptionEn: general.descriptionEn.trim(),
      badgeAr: general.badgeAr.trim() || undefined,
      badgeEn: general.badgeEn.trim() || undefined,
      isPopular: general.isPopular,
      featuresJson: features,
      sortOrder: Number(general.sortOrder),
      isActive: general.isActive,
      prices: formatPricesState(pricesState, isFreePlan),
      replacePriceOverrides: true,
      quotas: plan?.quotas,
    });
    if (success) {
      setStatusMessage({ type: "success", text: t("admin.financials.plans.saveSuccess") });
      setTimeout(() => onClose(), 800);
    } else {
      setStatusMessage({ type: "error", text: t("admin.financials.plans.saveError") });
    }
  };

  return (
    <div
      role="dialog" aria-modal="true" aria-labelledby="plan-editor-modal-title"
      className={`fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm ${getFontClass(locale)}`}
      dir={direction} onClick={(e) => { if (e.target === e.currentTarget && !isSaving) onClose(); }}
    >
      <div className="bg-surface-container-low rounded-2xl max-w-2xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-outline-variant/30 space-y-5 animate-in fade-in zoom-in duration-150">
        <div className="flex items-center justify-between pb-4 border-b border-outline-variant/20">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center">
              <Layers className="w-5 h-5" />
            </div>
            <div>
              <h3 id="plan-editor-modal-title" className="font-bold text-on-surface text-base">
                {isEditing
                  ? t("admin.financials.plans.modalEditTitle").replace("{name}", displayName)
                  : t("admin.financials.plans.modalAddTitle")}
              </h3>
              <p className="text-xs text-on-surface-variant">{t("admin.financials.plans.modalSubtitle")}</p>
            </div>
          </div>
          <button type="button" onClick={onClose} className="text-on-surface-variant hover:text-on-surface p-1.5 rounded-lg hover:bg-surface-container transition-colors cursor-pointer" aria-label={t("admin.shell.closeModal")}>
            <X className="w-5 h-5" />
          </button>
        </div>

        {statusMessage && (
          <div className={`p-3 rounded-xl text-xs flex items-center gap-2 ${statusMessage.type === "success" ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30" : "bg-error/15 text-error border border-error/30"}`}>
            {statusMessage.type === "success" ? <Check className="w-4 h-4 flex-shrink-0" /> : <AlertCircle className="w-4 h-4 flex-shrink-0" />}
            <span>{statusMessage.text}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <PlanGeneralFields data={general} onChange={(key, val) => setGeneral((p) => ({ ...p, [key]: val }))} isEditing={isEditing} />
          <PlanFeaturesEditor features={features} onChange={setFeatures} />
          <PlanPricingMatrix
            pricesState={pricesState}
            currencies={currencies}
            isFreePlan={isFreePlan}
            onPriceChange={(c, cy, v) =>
              setPricesState((p) => ({
                ...p,
                [c]: { ...(p[c] || { monthly: 0, yearly: 0, overrideEnabled: true }), [cy]: v },
              }))
            }
            onToggleOverride={(c, enabled) =>
              setPricesState((p) => ({
                ...p,
                [c]: { ...(p[c] || { monthly: 0, yearly: 0, overrideEnabled: enabled }), overrideEnabled: enabled },
              }))
            }
          />
          <div className="flex items-center justify-end gap-3 pt-4 border-t border-outline-variant/20">
            <button type="button" onClick={onClose} disabled={isSaving} className="px-4 py-2 rounded-xl text-xs font-semibold text-on-surface-variant hover:text-on-surface hover:bg-surface-container transition-colors cursor-pointer">
              {t("common.cancel")}
            </button>
            <AppButton type="submit" variant="primary" size="sm" isLoading={isSaving} leftIcon={<Save className="w-4 h-4" />}>
              {isEditing ? t("admin.financials.plans.modalSaveEdit") : t("admin.financials.plans.modalSaveAdd")}
            </AppButton>
          </div>
        </form>
      </div>
    </div>
  );
}

export default PlanEditorModal;
