"use client";

import React from "react";
import { BookOpen, Heart, ShoppingBag, Trash2, Pencil, Eye, EyeOff, Check, X } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { DigitalProductListEntry } from "../../types/settings.types";

interface DigitalProductRowProps {
  product: DigitalProductListEntry;
  isEditing: boolean;
  editTitle: string;
  editPrice: string;
  onEditTitleChange: (value: string) => void;
  onEditPriceChange: (value: string) => void;
  onStartEdit: (product: DigitalProductListEntry) => void;
  onSaveEdit: (product: DigitalProductListEntry) => void;
  onCancelEdit: () => void;
  onEditCourse: (course: { id: string; title: string }) => void;
  onUpdate?: (id: string, patch: { title?: string; price?: number; isActive?: boolean }) => Promise<boolean>;
  onRequestDelete: (product: DigitalProductListEntry) => void;
}

export function DigitalProductRow({
  product: p,
  isEditing,
  editTitle,
  editPrice,
  onEditTitleChange,
  onEditPriceChange,
  onStartEdit,
  onSaveEdit,
  onCancelEdit,
  onEditCourse,
  onUpdate,
  onRequestDelete,
}: DigitalProductRowProps) {
  const { t } = useTranslation();

  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container-lowest/60 border border-white/5 text-xs ${
        p.isActive === false ? "opacity-60" : ""
      }`}
    >
      {isEditing ? (
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <input
            type="text"
            value={editTitle}
            onChange={(e) => onEditTitleChange(e.target.value)}
            className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/40 text-on-surface text-xs"
          />
          {p.productType !== "LEAD_MAGNET" && (
            <input
              type="number"
              min={1}
              step="0.01"
              value={editPrice}
              onChange={(e) => onEditPriceChange(e.target.value)}
              className="w-24 px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/40 text-on-surface text-xs font-mono"
            />
          )}
          <button
            type="button"
            onClick={() => onSaveEdit(p)}
            className="p-1.5 rounded-lg bg-primary text-on-primary cursor-pointer"
            title={t("common.save")}
            aria-label={t("common.save")}
          >
            <Check className="w-3.5 h-3.5" />
          </button>
          <button
            type="button"
            onClick={onCancelEdit}
            className="p-1.5 rounded-lg bg-surface-container text-on-surface-variant cursor-pointer"
            title={t("common.cancel")}
            aria-label={t("common.cancel")}
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      ) : (
        <div className="flex items-center gap-2.5 min-w-0">
          {p.productType === "TIP" ? (
            <Heart className="w-4 h-4 text-rose-400 shrink-0" />
          ) : (
            <ShoppingBag className="w-4 h-4 text-primary shrink-0" />
          )}
          <span className="font-bold text-on-surface truncate">{p.title}</span>
          <span className="px-2 py-0.5 rounded-full bg-primary/15 text-primary font-mono text-[11px]">
            {p.price} {p.currency}
          </span>
          {p.isActive === false && (
            <span className="px-2 py-0.5 rounded-full bg-surface-container-highest text-on-surface-variant text-[10px]">
              {t("settings.productHiddenBadge")}
            </span>
          )}
          <span className="text-[11px] text-on-surface-variant">
            {t("settings.productSalesCount", { count: p.salesCount })}
          </span>
        </div>
      )}
      <div className="flex items-center gap-1.5 shrink-0">
        {(p.productType === "COURSE" || p.productType === "MEMBERSHIP") && (
          <button
            type="button"
            onClick={() => onEditCourse({ id: p.id, title: p.title })}
            className="px-2.5 py-1 rounded-lg bg-primary/15 text-primary font-bold flex items-center gap-1 cursor-pointer"
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>{t("settings.productCurriculumBtn")}</span>
          </button>
        )}
        {onUpdate && !isEditing && (
          <>
            <button
              type="button"
              onClick={() => void onUpdate(p.id, { isActive: p.isActive === false })}
              className="p-1.5 rounded-lg text-on-surface-variant hover:text-primary hover:bg-surface-container-high transition cursor-pointer"
              title={p.isActive === false ? t("settings.productShowTitle") : t("settings.productHideTitle")}
              aria-label={p.isActive === false ? t("settings.productShowTitle") : t("settings.productHideTitle")}
            >
              {p.isActive === false ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
            </button>
            <button
              type="button"
              onClick={() => onStartEdit(p)}
              className="p-1.5 rounded-lg text-on-surface-variant hover:text-on-surface hover:bg-surface-container-high transition cursor-pointer"
              title={t("settings.productQuickEditTitle")}
              aria-label={t("settings.productQuickEditTitle")}
            >
              <Pencil className="w-3.5 h-3.5" />
            </button>
          </>
        )}
        <button
          type="button"
          onClick={() => onRequestDelete(p)}
          className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/20 transition cursor-pointer"
          title={t("settings.productDeleteTitle")}
          aria-label={t("settings.productDeleteTitle")}
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
}
