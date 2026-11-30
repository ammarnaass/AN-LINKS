"use client";

import React, { useEffect, useState } from "react";
import { TicketPercent, Plus, Trash2, Loader2 } from "lucide-react";

interface CouponItem {
  id: string;
  code: string;
  discountType: string;
  discountValue: number;
  maxUses: number | null;
  usedCount: number;
  isActive: boolean;
}

export function CreatorCouponsCard() {
  const [coupons, setCoupons] = useState<CouponItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [code, setCode] = useState("");
  const [discountType, setDiscountType] = useState<"PERCENT" | "FIXED">("PERCENT");
  const [discountValue, setDiscountValue] = useState("20");
  const [maxUses, setMaxUses] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/products/coupons")
      .then(async (r) => {
        const d = await r.json().catch(() => null);
        if (r.ok && d?.success) {
          setCoupons(d.coupons || []);
        } else {
          setError(d?.error || "تعذر تحميل كوبونات الخصم");
        }
      })
      .catch(() => setError("تعذر الاتصال بالخادم أثناء تحميل الكوبونات"))
      .finally(() => setLoading(false));
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const res = await fetch("/api/products/coupons", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code,
          discountType,
          discountValue: Number(discountValue),
          maxUses: maxUses ? Number(maxUses) : null,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || "تعذر إنشاء الكوبون");
        return;
      }
      setCoupons((prev) => [data.coupon, ...prev]);
      setCode("");
      setMaxUses("");
    } catch {
      setError("تعذر الاتصال بالخادم أثناء إنشاء الكوبون");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    if (!window.confirm("هل تريد حذف هذا الكوبون نهائياً؟")) return;
    setError(null);
    try {
      const res = await fetch(`/api/products/coupons?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.success) {
        setError(data?.error || "تعذر حذف الكوبون");
        return;
      }
      setCoupons((prev) => prev.filter((c) => c.id !== id));
    } catch {
      setError("تعذر الاتصال بالخادم أثناء حذف الكوبون");
    }
  }

  return (
    <div className="rounded-3xl bg-surface-container-low border border-white/10 p-6 space-y-5" dir="rtl">
      <div className="flex items-center gap-2.5">
        <div className="w-9 h-9 rounded-xl bg-amber-500/15 text-amber-400 flex items-center justify-center">
          <TicketPercent className="w-4 h-4" />
        </div>
        <div>
          <h3 className="text-sm font-bold text-on-surface">كوبونات خصم متجرك (Store Coupons)</h3>
          <p className="text-xs text-on-surface-variant">أنشئ أكواد خصم لزيادة تحويلات المنتجات الرقمية والدورات.</p>
        </div>
      </div>

      <form onSubmit={handleCreate} className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
        <input
          type="text"
          required
          dir="ltr"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="كود الخصم: EID20"
          className="px-3 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-xs text-on-surface"
        />
        <select
          value={discountType}
          onChange={(e) => setDiscountType(e.target.value as "PERCENT" | "FIXED")}
          className="px-3 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-xs text-on-surface"
        >
          <option value="PERCENT">نسبة مئوية (%)</option>
          <option value="FIXED">مبلغ ثابت</option>
        </select>
        <input
          type="number"
          required
          min="1"
          step="0.5"
          value={discountValue}
          onChange={(e) => setDiscountValue(e.target.value)}
          placeholder="قيمة الخصم"
          className="px-3 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-xs text-on-surface"
        />
        <div className="flex gap-2">
          <input
            type="number"
            min="1"
            value={maxUses}
            onChange={(e) => setMaxUses(e.target.value)}
            placeholder="حد الاستخدام"
            className="w-24 px-2.5 py-2 rounded-xl bg-surface-container-lowest/80 border border-white/10 text-xs text-on-surface"
          />
          <button
            type="submit"
            disabled={saving}
            className="flex-1 px-3 py-2 rounded-xl bg-primary text-on-primary text-xs font-bold flex items-center justify-center gap-1 cursor-pointer"
          >
            {saving ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Plus className="w-3.5 h-3.5" />}
            <span>إضافة</span>
          </button>
        </div>
      </form>

      {error && <p className="text-xs text-error font-medium">{error}</p>}

      {loading ? (
        <div className="text-xs text-on-surface-variant flex items-center gap-2 py-2">
          <Loader2 className="w-3.5 h-3.5 animate-spin" /> جارٍ التحميل...
        </div>
      ) : coupons.length === 0 ? (
        <p className="text-xs text-on-surface-variant">لا توجد كوبونات مضافة لمتجرك حالياً.</p>
      ) : (
        <div className="space-y-2">
          {coupons.map((c) => (
            <div
              key={c.id}
              className="flex items-center justify-between p-3 rounded-2xl bg-surface-container-lowest/60 border border-white/5 text-xs"
            >
              <div className="flex items-center gap-2.5">
                <span className="px-2.5 py-0.5 rounded-lg bg-amber-500/15 text-amber-400 font-mono font-bold" dir="ltr">
                  {c.code}
                </span>
                <span className="font-semibold text-on-surface">
                  خصم {c.discountValue}
                  {c.discountType === "PERCENT" ? "%" : " ر.س"}
                </span>
                <span className="text-[11px] text-on-surface-variant">
                  (استخدم {c.usedCount}
                  {c.maxUses ? ` / ${c.maxUses}` : ""})
                </span>
              </div>
              <button
                type="button"
                onClick={() => handleDelete(c.id)}
                className="p-1.5 rounded-lg text-on-surface-variant hover:text-error"
                title="حذف الكوبون"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
