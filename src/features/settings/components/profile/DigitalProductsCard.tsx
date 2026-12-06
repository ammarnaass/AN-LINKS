"use client";

import React, { useEffect, useState } from "react";
import { ShoppingBag, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { MarketingFormState } from "./ProductMarketingOptions";
import { AiProductStudioModal } from "./AiProductStudioModal";
import { CourseCurriculumEditor } from "@/features/courses/components/CourseCurriculumEditor";
import { DigitalProductsList } from "./DigitalProductsList";
import { type VaultUploadMeta } from "./VaultFileUploader";
import { DigitalProductCreateForm, type ProductTypeOption } from "./DigitalProductCreateForm";

interface CreatorProduct {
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

/**
 * Creator Settings panel for publishing Digital Downloads and Tip Jar items on Bio pages.
 */
export function DigitalProductsCard() {
  const { t } = useTranslation();
  const [products, setProducts] = useState<CreatorProduct[]>([]);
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
    fetch("/api/products")
      .then(async (res) => {
        const data = await res.json().catch(() => null);
        if (res.ok && data?.success && Array.isArray(data.products)) {
          setProducts(data.products);
        } else {
          setError(data?.error || t("settings.productsLoadErr"));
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

      const res = await fetch("/api/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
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
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.success) {
        setError(data.error || t("settings.productsAddErr"));
        return;
      }
      setProducts((prev) => [data.product, ...prev]);
      setTitle("");
      setFileUrl("");
      setVaultMeta(null);
      setMarketing(INITIAL_MARKETING);
    } catch {
      setError(t("settings.aiSaveNetworkErr"));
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
      const res = await fetch(`/api/products/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(patch),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || t("settings.productsUpdateErr"));
        return false;
      }
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...data.product } : p)));
      return true;
    } catch {
      setError(t("settings.productsUpdateNetErr"));
      return false;
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || t("settings.productsDeleteErr"));
        return;
      }
      if (data.archived) {
        setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, isActive: false } : p)));
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== id));
      }
    } catch {
      setError(t("settings.productsDeleteNetErr"));
    }
  };

  return (
    <div className="p-6 rounded-3xl bg-surface-container-low border border-outline-variant/30 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-amber-500/10 text-amber-400 flex items-center justify-center shrink-0">
            <ShoppingBag className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-on-surface">{t("settings.productsTitle")}</h3>
            <p className="text-xs text-on-surface-variant">{t("settings.productsSubtitle")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsAiModalOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-primary/15 border border-primary/30 text-primary hover:bg-primary/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t("settings.productsAiBtn")}</span>
        </button>
      </div>

      <DigitalProductCreateForm
        products={products}
        title={title}
        setTitle={setTitle}
        price={price}
        setPrice={setPrice}
        productType={productType}
        setProductType={setProductType}
        bundleProductIds={bundleProductIds}
        setBundleProductIds={setBundleProductIds}
        fileUrl={fileUrl}
        setFileUrl={setFileUrl}
        vaultMeta={vaultMeta}
        setVaultMeta={setVaultMeta}
        marketing={marketing}
        setMarketing={setMarketing}
        isSaving={isSaving}
        onError={setError}
        onSubmit={handleCreate}
      />

      {error && <p className="text-xs text-error font-medium">{error}</p>}

      <DigitalProductsList
        products={products}
        onEditCourse={setEditingCourse}
        onUpdate={handleUpdateProduct}
        onDelete={handleDelete}
      />
      <CourseCurriculumEditor productId={editingCourse?.id || null} productTitle={editingCourse?.title} onClose={() => setEditingCourse(null)} />
      <AiProductStudioModal isOpen={isAiModalOpen} onClose={() => setIsAiModalOpen(false)} onPublished={(p) => setProducts((prev) => [{ ...p, productType: "DIGITAL", isActive: true, salesCount: 0 }, ...prev])} />
    </div>
  );
}
