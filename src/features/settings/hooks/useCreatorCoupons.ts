"use client";

import type React from "react";
import { useEffect, useState } from "react";
import { useTranslation } from "@/shared/i18n";
import {
  createCreatorCoupon,
  deleteCreatorCoupon,
  fetchCreatorCoupons,
} from "../services/settings-commerce.client";
import type { CreatorCouponItem } from "../types/settings.types";

/** Manages creator store coupon listing, creation, and deletion state. */
export function useCreatorCoupons() {
  const { t } = useTranslation();
  const [coupons, setCoupons] = useState<CreatorCouponItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = useState("20");
  const [maxUses, setMaxUses] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetchCreatorCoupons()
      .then(({ ok, data }) => {
        if (ok && data.success) setCoupons(data.coupons || []);
        else setError(data.error || t("settings.couponsLoadErr"));
      })
      .catch(() => setError(t("settings.couponsLoadNetErr")))
      .finally(() => setLoading(false));
  }, [t]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const { ok, data } = await createCreatorCoupon({
        code,
        discountType,
        discountValue: Number(discountValue),
        maxUses: maxUses ? Number(maxUses) : null,
      });
      if (!ok || !data.success || !data.coupon) {
        setError(data.error || t("settings.couponsCreateErr"));
        return;
      }
      setCoupons((prev) => [data.coupon!, ...prev]);
      setCode("");
      setMaxUses("");
    } catch {
      setError(t("settings.couponsCreateNetErr"));
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    setDeletingId(id);
    try {
      const { ok, data } = await deleteCreatorCoupon(id);
      if (!ok || !data.success) {
        setError(data.error || t("settings.couponsDeleteErr"));
        return;
      }
      setCoupons((prev) => prev.filter((c) => c.id !== id));
      setConfirmDeleteId(null);
    } catch {
      setError(t("settings.couponsDeleteNetErr"));
    } finally {
      setDeletingId(null);
    }
  }

  return {
    coupons,
    loading,
    saving,
    deletingId,
    confirmDeleteId,
    setConfirmDeleteId,
    code,
    setCode,
    discountType,
    setDiscountType,
    discountValue,
    setDiscountValue,
    maxUses,
    setMaxUses,
    error,
    handleCreate,
    handleDelete,
  };
}
