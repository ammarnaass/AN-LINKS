"use client";

import React from "react";
import { Plus } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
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
  const { t } = useTranslation();

  return (
    <form onSubmit={onSubmit} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
      <select
        aria-label={t("settings.productTypeDigital")}
        value={productType}
        onChange={(e) => setProductType(e.target.value as ProductTypeOption)}
        className="sm:col-span-3 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
      >
        <option value="DIGITAL">{t("settings.productTypeDigital")}</option>
        <option value="LEAD_MAGNET">{t("settings.productTypeLeadMagnet")}</option>
        <option value="BUNDLE">{t("settings.productTypeBundle")}</option>
        <option value="COURSE">{t("settings.productTypeCourse")}</option>
        <option value="MEMBERSHIP">{t("settings.productTypeMembership")}</option>
        <option value="LOCKED_MEDIA">{t("settings.productTypeLocked")}</option>
        <option value="TIP">{t("settings.productTypeTip")}</option>
      </select>

      <input
        type="text"
        required
        aria-label={productType === "TIP" ? t("settings.productTitleTipPlaceholder") : t("settings.productTitlePlaceholder")}
        placeholder={productType === "TIP" ? t("settings.productTitleTipPlaceholder") : t("settings.productTitlePlaceholder")}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        className="sm:col-span-4 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
      />

      <input
        type="number"
        aria-label={t("settings.productPricePlaceholder")}
        min={productType === "LEAD_MAGNET" || productType === "COURSE" || productType === "BUNDLE" ? 0 : 1}
        step="0.01"
        required
        disabled={productType === "LEAD_MAGNET"}
        value={productType === "LEAD_MAGNET" ? "0" : price}
        onChange={(e) => setPrice(e.target.value)}
        placeholder={t("settings.productPricePlaceholder")}
        className="sm:col-span-2 px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface font-mono disabled:opacity-60"
      />

      {productType === "BUNDLE" && (
        <BundleProductsSelector existingProducts={products} selectedIds={bundleProductIds} onChange={setBundleProductIds} />
      )}

      {(productType === "DIGITAL" || productType === "LOCKED_MEDIA" || productType === "LEAD_MAGNET") && (
        <div className="sm:col-span-9 space-y-2">
          <input
            type="url"
            aria-label={productType === "LOCKED_MEDIA" ? t("settings.productLockedUrlPlaceholder") : t("settings.productFileUrlPlaceholder")}
            placeholder={
              productType === "LOCKED_MEDIA"
                ? t("settings.productLockedUrlPlaceholder")
                : t("settings.productFileUrlPlaceholder")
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
          {t("settings.productAddToStore")}
        </AppButton>
      </div>
    </form>
  );
}
