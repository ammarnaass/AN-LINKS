"use client";

import React, { useEffect, useState } from "react";
import { TicketPercent, Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { ConfirmActionModal } from "@/shared/ui";
import {
  createCreatorCoupon,
  deleteCreatorCoupon,
  fetchCreatorCoupons,
} from "../../services/settings-commerce.client";
import { CreatorCouponForm } from "./CreatorCouponForm";
import { CreatorCouponRow } from "./CreatorCouponRow";
import type { CreatorCouponItem } from "../../types/settings.types";

export function CreatorCouponsCard() {
  const { t, direction } = useTranslation();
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

  return (
    <div className="rounded-3xl bg-surface-container-low border border-white/10 p-6 space-y-5 text-start" dir={direction}>
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
          <TicketPercent className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-on-surface">{t("settings.couponsTitle")}</h3>
          <p className="text-xs text-on-surface-variant">{t("settings.couponsSubtitle")}</p>
        </div>
      </div>

      <CreatorCouponForm
        code={code}
        onCodeChange={setCode}
        discountType={discountType}
        onDiscountTypeChange={setDiscountType}
        discountValue={discountValue}
        onDiscountValueChange={setDiscountValue}
        maxUses={maxUses}
        onMaxUsesChange={setMaxUses}
        saving={saving}
        onSubmit={handleCreate}
      />

      {error && <p className="text-xs text-error font-medium">{error}</p>}

      {loading ? (
        <div className="text-xs text-on-surface-variant flex items-center gap-2 py-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> {t("settings.couponsLoading")}
        </div>
      ) : coupons.length === 0 ? (
        <p className="text-xs text-on-surface-variant">{t("settings.couponsEmpty")}</p>
      ) : (
        <div className="space-y-2">
          {coupons.map((c) => (
            <CreatorCouponRow key={c.id} coupon={c} onRequestDelete={setConfirmDeleteId} />
          ))}
        </div>
      )}

      <ConfirmActionModal
        isOpen={Boolean(confirmDeleteId)}
        title={t("settings.couponsDeleteTitle")}
        description={t("settings.couponsDeleteConfirmDesc")}
        confirmLabel={t("common.delete")}
        isLoading={Boolean(deletingId)}
        onClose={() => setConfirmDeleteId(null)}
        onConfirm={() => {
          if (confirmDeleteId) return handleDelete(confirmDeleteId);
        }}
      />
    </div>
  );
}
