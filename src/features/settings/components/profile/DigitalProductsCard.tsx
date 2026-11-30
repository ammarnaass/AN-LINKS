"use client";

import React, { useEffect, useState } from "react";
import { ShoppingBag, Plus, Sparkles } from "lucide-react";
import { AppButton } from "@/shared/ui";
import { ProductMarketingOptions, MarketingFormState } from "./ProductMarketingOptions";
import { AiProductStudioModal } from "./AiProductStudioModal";
import { CourseCurriculumEditor } from "@/features/courses/components/CourseCurriculumEditor";
import { DigitalProductsList } from "./DigitalProductsList";
import { VaultFileUploader, type VaultUploadMeta } from "./VaultFileUploader";
import { BundleProductsSelector } from "./BundleProductsSelector";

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
  const [products, setProducts] = useState<CreatorProduct[]>([]);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("49");
  const [productType, setProductType] = useState<"DIGITAL" | "TIP" | "LOCKED_MEDIA" | "COURSE" | "MEMBERSHIP" | "LEAD_MAGNET" | "BUNDLE">("DIGITAL");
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
          setError(data?.error || "تعذر تحميل المنتجات الرقمية");
        }
      })
      .catch(() => setError("تعذر الاتصال بالخادم أثناء تحميل المنتجات"));
  }, []);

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
        setError(data.error || "تعذر إضافة المنتج");
        return;
      }
      setProducts((prev) => [data.product, ...prev]);
      setTitle("");
      setFileUrl("");
      setVaultMeta(null);
      setMarketing(INITIAL_MARKETING);
    } catch {
      setError("تعذر الاتصال بالخادم");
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
        setError(data?.error || "تعذر تحديث المنتج");
        return false;
      }
      setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...data.product } : p)));
      return true;
    } catch {
      setError("تعذر الاتصال بالخادم أثناء تحديث المنتج");
      return false;
    }
  };

  const handleDelete = async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/products/${encodeURIComponent(id)}`, { method: "DELETE" });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || "تعذر حذف المنتج");
        return;
      }
      if (data.archived) {
        setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, isActive: false } : p)));
      } else {
        setProducts((prev) => prev.filter((p) => p.id !== id));
      }
    } catch {
      setError("تعذر الاتصال بالخادم أثناء حذف المنتج");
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
            <h3 className="text-base font-bold text-on-surface">المتجر الرقمي وصندوق الدعم (Tip Jar)</h3>
            <p className="text-xs text-on-surface-variant">
              بع كتبك الإلكترونية وقوالبك أو استقبل الدعم المالي المباشر من جمهورك
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setIsAiModalOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-primary/15 border border-primary/30 text-primary hover:bg-primary/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
        >
          <Sparkles className="w-4 h-4" />
          <span>توليد منتج بالذكاء الاصطناعي</span>
        </button>
      </div>

      <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-12 gap-3 text-xs">
        <select
          value={productType}
          onChange={(e) => setProductType(e.target.value as any)}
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
              placeholder={productType === "LOCKED_MEDIA" ? "رابط الفيديو/المحتوى الحصري (https://...)" : "رابط تحميل الملف (https://...) أو ارفع للخزنة الآمنة أدناه"}
              value={fileUrl}
              onChange={(e) => setFileUrl(e.target.value)}
              dir="ltr"
              className="w-full px-3 py-2 rounded-xl bg-surface-container-lowest border border-outline-variant/40 text-on-surface"
            />
            <VaultFileUploader value={vaultMeta} onUploaded={setVaultMeta} onError={setError} />
          </div>
        )}

        {productType !== "TIP" && <ProductMarketingOptions state={marketing} onChange={setMarketing} existingProducts={products} />}

        <div className="sm:col-span-3">
          <AppButton type="submit" variant="primary" size="sm" fullWidth isLoading={isSaving} leftIcon={<Plus className="w-3.5 h-3.5" />}>
            إضافة للمتجر
          </AppButton>
        </div>
      </form>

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
