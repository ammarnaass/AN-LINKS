"use client";

import React from "react";
import { ShoppingBag, Sparkles } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { AiProductStudioModal } from "./AiProductStudioModal";
import { CourseCurriculumEditor } from "@/features/courses";
import { DigitalProductsList } from "./DigitalProductsList";
import { DigitalProductCreateForm } from "./DigitalProductCreateForm";
import { useDigitalProducts } from "../../hooks/useDigitalProducts";

/**
 * Creator Settings panel for publishing Digital Downloads and Tip Jar items on Bio pages.
 */
export function DigitalProductsCard() {
  const { t } = useTranslation();
  const s = useDigitalProducts(t);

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
          onClick={() => s.setIsAiModalOpen(true)}
          className="px-3.5 py-2 rounded-xl bg-primary/15 border border-primary/30 text-primary hover:bg-primary/25 text-xs font-bold flex items-center gap-1.5 cursor-pointer transition"
        >
          <Sparkles className="w-4 h-4" />
          <span>{t("settings.productsAiBtn")}</span>
        </button>
      </div>

      <DigitalProductCreateForm
        products={s.products}
        title={s.title}
        setTitle={s.setTitle}
        price={s.price}
        setPrice={s.setPrice}
        productType={s.productType}
        setProductType={s.setProductType}
        bundleProductIds={s.bundleProductIds}
        setBundleProductIds={s.setBundleProductIds}
        fileUrl={s.fileUrl}
        setFileUrl={s.setFileUrl}
        vaultMeta={s.vaultMeta}
        setVaultMeta={s.setVaultMeta}
        marketing={s.marketing}
        setMarketing={s.setMarketing}
        isSaving={s.isSaving}
        onError={s.setError}
        onSubmit={s.handleCreate}
      />

      {s.error && <p className="text-xs text-error font-medium">{s.error}</p>}

      <DigitalProductsList
        products={s.products}
        onEditCourse={s.setEditingCourse}
        onUpdate={s.handleUpdateProduct}
        onDelete={s.handleDelete}
      />
      <CourseCurriculumEditor
        productId={s.editingCourse?.id || null}
        productTitle={s.editingCourse?.title}
        onClose={() => s.setEditingCourse(null)}
      />
      <AiProductStudioModal
        isOpen={s.isAiModalOpen}
        onClose={() => s.setIsAiModalOpen(false)}
        onPublished={(p) =>
          s.setProducts((prev) => [{ ...p, productType: "DIGITAL", isActive: true, salesCount: 0 }, ...prev])
        }
      />
    </div>
  );
}
