"use client";

import type React from "react";
import { useEffect, useState } from "react";
import type { MarketingFormState } from "../components/profile/ProductMarketingOptions";
import type { VaultUploadMeta } from "../components/profile/VaultFileUploader";
import type { ProductTypeOption } from "../components/profile/DigitalProductCreateForm";
import {
  createCreatorDigitalProduct,
  deleteCreatorDigitalProduct,
  fetchCreatorDigitalProducts,
  updateCreatorDigitalProduct,
} from "../services/settings-commerce.client";

export interface CreatorDigitalProductRow {
  id: string;
  title: string;
  description?: string | null;
  price: number;
  currency: string;
  productType: string;
  fileUrl?: string | null;
  isActive: boolean;
  salesCount: number;
  isScarcityActive?: boolean;
  isOrderBumpActive?: boolean;
}

const INITIAL_MARKETING: MarketingFormState = {
  isScarcityActive: false,
  flashSalePrice: "",
  flashSaleHours: "24",
  stockLimit: "",
  isOrderBumpActive: false,
  orderBumpProductId: "",
  bumpPrice: "",
  bumpHeadline: "",
  pppEnabled: false,
};

/** Manage creator digital products list, form inputs, scarcity/bump options, and CRUD mutations. */
export function useDigitalProducts(t: (key: string) => string) {
  const [products, setProducts] = useState<CreatorDigitalProductRow[]>([]);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("49");
  const [productType, setProductType] = useState<ProductTypeOption>("DIGITAL");
  const [bundleProductIds, setBundleProductIds] = useState<string[]>([]);
  const [fileUrl, setFileUrl] = useState("");
  const [vaultMeta, setVaultMeta] = useState<VaultUploadMeta | null>(null);
  const [marketing, setMarketing] = useState<MarketingFormState>(INITIAL_MARKETING);
  const [isAiModalOpen, setIsAiModalOpen] = useState(false);
  const [editingCourse, setEditingCourse] = useState<{ id: string; title: string } | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCreatorDigitalProducts()
      .then(({ ok, data }) => {
        if (ok && data.success && Array.isArray(data.products)) {
          setProducts(data.products as CreatorDigitalProductRow[]);
        } else {
          setError(data.error || t("settings.productsLoadErr"));
        }
      })
      .catch(() => setError(t("settings.productsLoadNetErr")));
  }, [t]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsSaving(true);
    try {
      const hoursNum = Number(marketing.flashSaleHours);
      const flashSaleEndsAt =
        marketing.isScarcityActive && Number.isFinite(hoursNum) && hoursNum > 0
          ? new Date(Date.now() + hoursNum * 3600_000).toISOString()
          : undefined;

      const { ok, data } = await createCreatorDigitalProduct({
        title,
        price: productType === "LEAD_MAGNET" ? 0 : Number(price),
        productType,
        bundleProductIds: productType === "BUNDLE" ? bundleProductIds : undefined,
        fileUrl: productType !== "TIP" && productType !== "BUNDLE" ? fileUrl : undefined,
        vaultAssetKey: vaultMeta?.vaultAssetKey,
        vaultFileName: vaultMeta?.vaultFileName,
        vaultContentType: vaultMeta?.vaultContentType,
        isScarcityActive: marketing.isScarcityActive,
        flashSalePrice: marketing.flashSalePrice ? Number(marketing.flashSalePrice) : undefined,
        flashSaleEndsAt,
        stockLimit: marketing.stockLimit ? Number(marketing.stockLimit) : undefined,
        isOrderBumpActive: marketing.isOrderBumpActive,
        orderBumpProductId: marketing.orderBumpProductId || undefined,
        bumpPrice: marketing.bumpPrice ? Number(marketing.bumpPrice) : undefined,
        bumpHeadline: marketing.bumpHeadline || undefined,
        pppEnabled: marketing.pppEnabled,
      });
      if (!ok || !data.success || !data.product) {
        setError(data.error || t("settings.productsCreateErr"));
        return;
      }
      setProducts((prev) => [data.product as CreatorDigitalProductRow, ...prev]);
      setTitle("");
      setFileUrl("");
      setVaultMeta(null);
      setBundleProductIds([]);
      setMarketing(INITIAL_MARKETING);
    } catch {
      setError(t("settings.productsCreateNetErr"));
    } finally {
      setIsSaving(false);
    }
  };

  const handleUpdateProduct = async (
    id: string,
    patch: { title?: string; price?: number; isActive?: boolean }
  ): Promise<boolean> => {
    setError(null);
    try {
      const { ok, data } = await updateCreatorDigitalProduct(id, patch);
      if (!ok || !data.success) {
        setError(data.error || t("settings.productsUpdateErr"));
        return false;
      }
      setProducts((prev) =>
        prev.map((p) => (p.id === id ? { ...p, ...(data.product as Partial<CreatorDigitalProductRow>) } : p))
      );
      return true;
    } catch {
      setError(t("settings.productsUpdateNetErr"));
      return false;
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      const { ok, data } = await deleteCreatorDigitalProduct(id);
      if (!ok || !data.success) {
        setError(data.error || t("settings.productsDeleteErr"));
        return;
      }
      if (data.archived) setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, isActive: false } : p)));
      else setProducts((prev) => prev.filter((p) => p.id !== id));
    } catch {
      setError(t("settings.productsDeleteNetErr"));
    }
  };

  return {
    products, setProducts, title, setTitle, price, setPrice, productType, setProductType,
    bundleProductIds, setBundleProductIds, fileUrl, setFileUrl, vaultMeta, setVaultMeta,
    marketing, setMarketing, isAiModalOpen, setIsAiModalOpen, editingCourse, setEditingCourse,
    isSaving, error, setError, handleCreate, handleUpdateProduct, handleDelete,
  };
}
