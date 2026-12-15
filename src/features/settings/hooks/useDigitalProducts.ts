"use client";

import type React from "react";
import { useEffect, useState } from "react";
import type {
  MarketingFormState,
  ProductTypeOption,
  VaultUploadMeta,
} from "../types/settings.types";
import {
  createCreatorDigitalProduct,
  deleteCreatorDigitalProduct,
  fetchCreatorDigitalProducts,
  updateCreatorDigitalProduct,
} from "../services/settings-commerce.client";

import {
  buildDigitalProductPayload,
  INITIAL_MARKETING_FORM,
  type CreatorDigitalProductRow,
} from "./digital-products.helper";

export type { CreatorDigitalProductRow };

/** Manage creator digital products list, form inputs, scarcity/bump options, and CRUD mutations. */
export function useDigitalProducts(t: (key: string) => string) {
  const [products, setProducts] = useState<CreatorDigitalProductRow[]>([]);
  const [title, setTitle] = useState("");
  const [price, setPrice] = useState("49");
  const [productType, setProductType] = useState<ProductTypeOption>("DIGITAL");
  const [bundleProductIds, setBundleProductIds] = useState<string[]>([]);
  const [fileUrl, setFileUrl] = useState("");
  const [vaultMeta, setVaultMeta] = useState<VaultUploadMeta | null>(null);
  const [marketing, setMarketing] = useState<MarketingFormState>(INITIAL_MARKETING_FORM);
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
      const { ok, data } = await createCreatorDigitalProduct(
        buildDigitalProductPayload({
          title,
          price,
          productType,
          bundleProductIds,
          fileUrl,
          vaultMeta,
          marketing,
        })
      );
      if (!ok || !data.success || !data.product) {
        setError(data.error || t("settings.productsCreateErr"));
        return;
      }
      setProducts((prev) => [data.product as CreatorDigitalProductRow, ...prev]);
      setTitle("");
      setFileUrl("");
      setVaultMeta(null);
      setBundleProductIds([]);
      setMarketing(INITIAL_MARKETING_FORM);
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
