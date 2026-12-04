"use client";

import React from "react";
import { Plus } from "lucide-react";
import { AppButton } from "@/shared/ui";
import { ProductMarketingOptions, MarketingFormState } from "./ProductMarketingOptions";
import { VaultFileUploader, type VaultUploadMeta } from "./VaultFileUploader";
import { BundleProductsSelector } from "./BundleProductsSelector";

export type ProductTypeOption =
  | "DIGITAL"
  | "TIP"
  | "LOCKED_MEDIA"
  | "COURSE"
  | "MEMBERSHIP"
  | "LEAD_MAGNET"
  | "BUNDLE";

interface ExistingProductSummary {
  id: string;
  title: string;
  price: number;
  productType: string;
}

interface DigitalProductCreateFormProps {
  products: ExistingProductSummary[];
  title: string;
  setTitle: (v: string) => void;
  price: string;
  setPrice: (v: string) => void;
  productType: ProductTypeOption;
  setProductType: (v: ProductTypeOption) => void;
  bundleProductIds: string[];
  setBundleProductIds: (v: string[]) => void;
  fileUrl: string;
  setFileUrl: (v: string) => void;
  vaultMeta: VaultUploadMeta | null;
  setVaultMeta: (v: VaultUploadMeta | null) => void;
  marketing: MarketingFormState;
  setMarketing: (v: MarketingFormState) => void;
  isSaving: boolean;
  onError: (msg: string | null) => void;
  onSubmit: (e: React.FormEvent) => void;
}

/** Form for creating a digital product, tip jar, lead magnet, bundle, or mini-course. */
export function DigitalProductCreateForm({
  products,
  title,
  setTitle,
  price,
  setPrice,
  productType,
  setProductType,
  bundleProductIds,
  setBundleProductIds,
  fileUrl,
  setFileUrl,
  vaultMeta,
  setVaultMeta,
  marketing,
  setMarketing,
  isSaving,
  onError,
  onSubmit,
}: DigitalProductCreateFormProps) {
  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
      <select
        value={productType}
        onChange={(e) => setProductType(e.target.value as ProductTypeOption)}
        className="sm:col-span-3 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
      >
        <option value="DIGITAL">منتج رقمي (ملف/دليل)</option>
        <option value="LEAD_MAGNET">دليل مجاني (Lead Magnet)</option>
        <option value="BUNDLE">باقة مجمعة (Bundle)</option>
        <option value="COURSE">دورة مصغّرة (LMS)</option>
        <option value="MEMBERSHIP">عضوية شهرية</option>
        <option value="LOCKED_MEDIA">محتوى مقفل (LOCKED_MEDIA)</option>
        <option value="TIP">دعم مالي (Tip Jar)</option>
      </select>

      <input
        type="text"
        required
        placeholder={productType === "TIP" ? "ادعمني بكوب قهوة ☕" : "عنوان المنتج الرقمي..."}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="sm:col-span-4 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
      />

      <input
        type="number"
        min={productType === "LEAD_MAGNET" ? 0 : 1}
        step="0.01"
        required
        disabled={productType === "LEAD_MAGNET"}
        value={productType === "LEAD_MAGNET" ? "0" : price}
        onChange={(e) => setPrice(e.target.value)}
        placeholder="السعر (SAR)"
        className="sm:col-span-2 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface font-mono disabled:opacity-60"
      />

      {productType === "BUNDLE" && (
        <BundleProductsSelector existingProducts={products} selectedIds={bundleProductIds} onChange={setBundleProductIds} />
      )}

      {productType !== "TIP" && productType !== "BUNDLE" && (
        <div className="sm:col-span-9 space-y-2">
          <input
            type="url"
            placeholder={
              productType === "LOCKED_MEDIA"
                ? "رابط الفيديو/المحتوى الحصري (https://...)"
                : "رابط تحميل الملف (https://...) أو ارفع للخزنة الآمنة أدناه"
            }
            value={fileUrl}
            onChange={(e) => setFileUrl(e.target.value)}
            dir="ltr"
            className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
          />
          <VaultFileUploader value={vaultMeta} onUploaded={setVaultMeta} onError={onError} />
        </div>
      )}

      {productType !== "TIP" && <ProductMarketingOptions state={marketing} onChange={setMarketing} existingProducts={products} />}

      <div className="sm:col-span-3">
        <AppButton type="submit" variant="primary" size="sm" fullWidth isLoading={isSaving} leftIcon={<Plus className="w-3.5 h-3.5" />}>
          إضافة للمتجر
        </AppButton>
      </div>
    </form>
  );
}
