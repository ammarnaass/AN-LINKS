"use client";

import React, { useState } from "react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import type { DigitalProductListEntry } from "../../types/settings.types";
import { DigitalProductRow } from "./DigitalProductRow";

export type { DigitalProductListEntry };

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
        <DigitalProductRow
          key={p.id}
          product={p}
          isEditing={editingId === p.id}
          editTitle={editTitle}
          editPrice={editPrice}
          onEditTitleChange={setEditTitle}
          onEditPriceChange={setEditPrice}
          onStartEdit={startEdit}
          onSaveEdit={(item) => void saveEdit(item)}
          onCancelEdit={() => setEditingId(null)}
          onEditCourse={onEditCourse}
          onUpdate={onUpdate}
          onRequestDelete={setConfirmTarget}
        />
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
