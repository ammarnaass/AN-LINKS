"use client";

import React from "react";
import { BookOpen, Heart, ShoppingBag, Trash2 } from "lucide-react";

export interface DigitalProductListEntry {
  id: string;
  title: string;
  price: number;
  currency: string;
  productType: string;
  salesCount: number;
}

interface DigitalProductsListProps {
  products: DigitalProductListEntry[];
  onEditCourse: (course: { id: string; title: string }) => void;
  onDelete: (id: string) => void;
}

export function DigitalProductsList({
  products,
  onEditCourse,
  onDelete,
}: DigitalProductsListProps) {
  if (products.length === 0) return null;

  return (
    <div className="space-y-2">
      {products.map((p) => (
        <div
          key={p.id}
          className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-surface-container-lowest/60 border border-white/5 text-xs"
        >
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
            <span className="text-[11px] text-on-surface-variant">({p.salesCount} عملية)</span>
          </div>
          <div className="flex items-center gap-1.5 shrink-0">
            {(p.productType === "COURSE" || p.productType === "MEMBERSHIP") && (
              <button
                type="button"
                onClick={() => onEditCourse({ id: p.id, title: p.title })}
                className="px-2.5 py-1 rounded-lg bg-primary/15 text-primary font-bold flex items-center gap-1 cursor-pointer"
              >
                <BookOpen className="w-3.5 h-3.5" />
                <span>المنهج</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => onDelete(p.id)}
              className="p-1.5 rounded-lg text-on-surface-variant hover:text-error hover:bg-error-container/20 transition"
              title="حذف المنتج"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
