"use client";

import React, { useState } from "react";
import { BookOpen, Heart, ShoppingBag, Trash2, Pencil, Eye, EyeOff, Check, X } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";

export interface DigitalProductListEntry {
  id: string;
  title: string;
  price: number;
  currency: string;
  productType: string;
  salesCount: number;
  isActive?: boolean;
}

interface DigitalProductsListProps {
  products: DigitalProductListEntry[];
  onEditCourse: (course: { id: string; title: string }) => void;
  onUpdate?: (id: string, patch: { title?: string; price?: number; isActive?: boolean }) => Promise<boolean>;
  onDelete: (id: string) => void;
}

export function DigitalProductsList({
  products,
  onEditCourse,
  onUpdate,
  onDelete,
}: DigitalProductsListProps) {
  const { t } = useTranslation();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [confirmTarget, setConfirmTarget] = useState<DigitalProductListEntry | null>(null);

  if (products.length === 0) return null;

  const startEdit = (p: DigitalProductListEntry) => {
    setEditingId(p.id);
    setEditTitle(p.title);
    setEditPrice(String(p.price));
  };

  const saveEdit = async (p: DigitalProductListEntry) => {
    if (!onUpdate) return;
    const ok = await onUpdate(p.id, {
      title: editTitle.trim(),
      ...(p.productType !== "LEAD_MAGNET" ? { price: Number(editPrice) } : {}),
    });
    if (ok) setEditingId(null);
  };

  return (
    <div className="space-y-2">
      {products.map((p) => (
        <div
          key={p.id}
          className={`flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container-lowest/60 border border-white/5 text-xs ${
            p.isActive === false ? "opacity-60" : ""
          }`}
        >
          {editingId === p.id ? (
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <input
                type="text"
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="flex-1 min-w-[160px] px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/40 text-on-surface text-xs"
              />
              {p.productType !== "LEAD_MAGNET" && (
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  value={editPrice}
                  onChange={(e) => setEditPrice(e.target.value)}
                  className="w-24 px-2.5 py-1 rounded-lg bg-surface-container border border-outline-variant/40 text-on-surface text-xs font-mono"
                />
              )}
              <button
                type="button"
                onClick={() => void saveEdit(p)}
                className="p-1.5 rounded-lg bg-primary text-on-primary cursor-pointer"
                title={t("common.save")}
                aria-label={t("common.save")}
              >
                <Check className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setEditingId(null)}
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
            {onUpdate && editingId !== p.id && (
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
                  onClick={() => startEdit(p)}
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
              onClick={() => setConfirmTarget(p)}
              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/20 transition cursor-pointer"
              title={t("settings.productDeleteTitle")}
              aria-label={t("settings.productDeleteTitle")}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}

      <ConfirmActionModal
        isOpen={Boolean(confirmTarget)}
        title={t("settings.productDeleteTitle")}
        description={confirmTarget ? t("settings.productDeleteConfirmDesc", { title: confirmTarget.title }) : ""}
        confirmLabel={t("common.delete")}
        onClose={() => setConfirmTarget(null)}
        onConfirm={() => {
          if (confirmTarget) {
            onDelete(confirmTarget.id);
            setConfirmTarget(null);
          }
        }}
      />
    </div>
  );
}
