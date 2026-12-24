"use client";

import React from "react";
import { AppInput } from "@/shared/ui";
import { useTranslation } from "@/shared/i18n";

export interface PlanGeneralData {
  slug: string;
  nameAr: string;
  nameEn: string;
  descriptionAr: string;
  descriptionEn: string;
  badgeAr: string;
  badgeEn: string;
  isPopular: boolean;
  sortOrder: number;
  isActive: boolean;
}

export const INITIAL_PLAN_GENERAL: PlanGeneralData = {
  slug: "",
  nameAr: "",
  nameEn: "",
  descriptionAr: "",
  descriptionEn: "",
  badgeAr: "",
  badgeEn: "",
  isPopular: false,
  sortOrder: 0,
  isActive: true,
};

export interface PlanGeneralFieldsProps {
  data: PlanGeneralData;
  onChange: <K extends keyof PlanGeneralData>(key: K, value: PlanGeneralData[K]) => void;
  isEditing: boolean;
}

export function PlanGeneralFields({ data, onChange, isEditing }: PlanGeneralFieldsProps) {
  const { t, locale } = useTranslation();
  const isAr = locale === "ar";

  return (
    <>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AppInput
          label={t("admin.financials.plans.slugLabel")}
          placeholder="free, pro, business..."
          value={data.slug}
          onChange={(e) => onChange("slug", e.target.value)}
          disabled={isEditing}
          dir="ltr"
        />
        <AppInput
          label={t("admin.financials.plans.nameArLabel")}
          placeholder="باقة المحترفين"
          value={data.nameAr}
          onChange={(e) => onChange("nameAr", e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AppInput
          label={t("admin.financials.plans.nameEnLabel")}
          placeholder="Pro"
          value={data.nameEn}
          onChange={(e) => onChange("nameEn", e.target.value)}
          dir="ltr"
        />
        <AppInput
          label={t("admin.financials.plans.badgeLabel")}
          placeholder={t("admin.financials.plans.badgePlaceholder")}
          value={data.badgeAr}
          onChange={(e) => onChange("badgeAr", e.target.value)}
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AppInput
          label={isAr ? "الشارة بالإنجليزية (اختياري)" : "Badge (English)"}
          placeholder="Most Popular"
          value={data.badgeEn}
          onChange={(e) => onChange("badgeEn", e.target.value)}
          dir="ltr"
        />
        <div className="flex items-center gap-3 pt-5">
          <label className="text-xs font-bold text-on-surface">
            {isAr ? "تمييز كـ الأكثر شعبية" : "Highlight as Most Popular"}
          </label>
          <button
            type="button"
            onClick={() => onChange("isPopular", !data.isPopular)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              data.isPopular
                ? "bg-primary/15 text-primary border border-primary/40"
                : "bg-surface-container text-on-surface-variant border border-outline-variant/30"
            }`}
          >
            {data.isPopular ? (isAr ? "مميّزة" : "Popular") : (isAr ? "عادية" : "Standard")}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-on-surface mb-1">
            {t("admin.financials.plans.descLabel")}
          </label>
          <textarea
            rows={2}
            placeholder={t("admin.financials.plans.descPlaceholder")}
            value={data.descriptionAr}
            onChange={(e) => onChange("descriptionAr", e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none focus:ring-1 focus:ring-primary resize-none"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-on-surface mb-1">
            {isAr ? "الوصف بالإنجليزية" : "Description (English)"}
          </label>
          <textarea
            rows={2}
            dir="ltr"
            placeholder="Plan summary for English and international visitors..."
            value={data.descriptionEn}
            onChange={(e) => onChange("descriptionEn", e.target.value)}
            className="w-full px-3.5 py-2 rounded-xl border border-outline-variant/40 bg-surface-container text-on-surface text-xs outline-none focus:ring-1 focus:ring-primary resize-none"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 items-center">
        <AppInput
          label={t("admin.financials.plans.sortOrderLabel")}
          type="number"
          value={data.sortOrder}
          onChange={(e) => onChange("sortOrder", Number(e.target.value))}
        />
        <div className="flex items-center gap-3 pt-4">
          <label className="text-xs font-bold text-on-surface">{t("admin.financials.plans.statusLabel")}</label>
          <button
            type="button"
            onClick={() => onChange("isActive", !data.isActive)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer ${
              data.isActive
                ? "bg-emerald-500/15 text-emerald-400 border border-emerald-500/30"
                : "bg-surface-container text-on-surface-variant border border-outline-variant/30"
            }`}
          >
            {data.isActive ? t("admin.financials.plans.statusActive") : t("admin.financials.plans.statusDraft")}
          </button>
        </div>
      </div>
    </>
  );
}

export default PlanGeneralFields;
