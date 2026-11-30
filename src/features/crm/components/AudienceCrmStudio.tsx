"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Users, Search, Sparkles, Tag, Mail, Phone, Loader2, DollarSign, Download } from "lucide-react";
import type { AudienceCustomerDTO, CrmSummaryStats } from "../types/crm.types";
import { escapeCsvCell } from "@/shared/utils/csv";

export function AudienceCrmStudio() {
  const [customers, setCustomers] = useState<AudienceCustomerDTO[]>([]);
  const [summary, setSummary] = useState<CrmSummaryStats>({
    totalCustomers: 0,
    vipCount: 0,
    totalLtv: 0,
    repeatBuyers: 0,
  });
  const [query, setQuery] = useState("");
  const [tagFilter, setTagFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [updatingCustomerId, setUpdatingCustomerId] = useState<string | null>(null);
  const [newTagInput, setNewTagInput] = useState("");

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (tagFilter.trim()) params.set("tag", tagFilter.trim());
      const res = await fetch(`/api/crm/customers?${params.toString()}`);
      const data = await res.json().catch(() => null);
      if (res.ok && data?.success) {
        setCustomers(data.customers || []);
        if (data.summary) setSummary(data.summary);
      } else {
        setError(data?.error || "تعذر تحميل سجل الجمهور");
      }
    } catch {
      setError("خطأ في الاتصال بالخادم أثناء تحميل سجل العملاء");
    } finally {
      setLoading(false);
    }
  }, [query, tagFilter]);

  useEffect(() => {
    const t = setTimeout(() => {
      void fetchCustomers();
    }, 200);
    return () => clearTimeout(t);
  }, [fetchCustomers]);

  async function handleAddTag(customer: AudienceCustomerDTO) {
    const clean = newTagInput.trim().slice(0, 40);
    if (!clean || updatingCustomerId === customer.id) return;
    setError(null);
    setUpdatingCustomerId(customer.id);
    const nextTags = Array.from(new Set([...customer.tags, clean])).slice(0, 20);
    try {
      const res = await fetch("/api/crm/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: customer.id, tags: nextTags }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success !== false) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === customer.id ? { ...c, tags: nextTags } : c))
        );
        setNewTagInput("");
        setEditingId(null);
      } else {
        setError(d?.error || "تعذر إضافة الوسم للعميل");
      }
    } catch {
      setError("خطأ في الاتصال بالخادم أثناء إضافة الوسم");
    } finally {
      setUpdatingCustomerId(null);
    }
  }

  async function handleRemoveTag(customer: AudienceCustomerDTO, tagToRemove: string) {
    if (updatingCustomerId === customer.id) return;
    setError(null);
    setUpdatingCustomerId(customer.id);
    const nextTags = customer.tags.filter((t) => t !== tagToRemove);
    try {
      const res = await fetch("/api/crm/customers", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ customerId: customer.id, tags: nextTags }),
      });
      const d = await res.json().catch(() => null);
      if (res.ok && d?.success !== false) {
        setCustomers((prev) =>
          prev.map((c) => (c.id === customer.id ? { ...c, tags: nextTags } : c))
        );
      } else {
        setError(d?.error || "تعذر إزالة الوسم");
      }
    } catch {
      setError("خطأ في الاتصال بالخادم أثناء حذف الوسم");
    } finally {
      setUpdatingCustomerId(null);
    }
  }

  const handleExportCsv = () => {
    if (customers.length === 0) return;
    const header = ["الاسم", "البريد الإلكتروني", "الجوال", "إجمالي الإنفاق", "الطلبات", "الحجوزات", "الوسوم"];
    const lines = [
      header.map(escapeCsvCell).join(","),
      ...customers.map((c) =>
        [c.name || "", c.email, c.phone || "", c.totalSpent.toFixed(2), c.ordersCount, c.bookingsCount, c.tags.join(" | ")]
          .map(escapeCsvCell)
          .join(",")
      ),
    ];
    const blob = new Blob(["\uFEFF" + lines.join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `crm-customers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const presetTags = ["", "مشتري-منتج", "حجز-موعد", "مشترك-نشرة", "VIP"];

  return (
    <div className="space-y-6" dir="rtl">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>إجمالي الجمهور الموحد</span>
            <Users className="w-4 h-4 text-primary" />
          </div>
          <p className="text-2xl font-bold text-on-surface mt-2">{summary.totalCustomers.toLocaleString("ar-SA")}</p>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>القيمة الدائمة (LTV)</span>
            <DollarSign className="w-4 h-4 text-emerald-400" />
          </div>
          <p className="text-2xl font-bold text-emerald-400 mt-2">{summary.totalLtv.toFixed(2)} ر.س</p>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>عملاء VIP</span>
            <Sparkles className="w-4 h-4 text-amber-400" />
          </div>
          <p className="text-2xl font-bold text-on-surface mt-2">{summary.vipCount.toLocaleString("ar-SA")}</p>
        </div>

        <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5">
          <div className="flex items-center justify-between text-xs text-on-surface-variant">
            <span>عملاء متكررون</span>
            <Tag className="w-4 h-4 text-primary" />
          </div>
          <p className="text-2xl font-bold text-on-surface mt-2">{summary.repeatBuyers.toLocaleString("ar-SA")}</p>
        </div>
      </div>

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-on-surface-variant absolute right-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="ابحث بالاسم أو البريد أو الجوال..."
              className="w-full pr-9 pl-4 py-2 rounded-xl bg-surface border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {presetTags.map((t) => (
              <button
                key={t || "all"}
                type="button"
                onClick={() => setTagFilter(t)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  tagFilter === t
                    ? "bg-primary text-on-primary"
                    : "bg-surface text-on-surface-variant border border-outline-variant/40 hover:border-primary/40"
                }`}
              >
                {t || "الكل"}
              </button>
            ))}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={customers.length === 0}
              className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-bold text-on-surface hover:border-primary/40 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-primary" />
              <span>تصدير CSV</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-bold">
            {error}
          </div>
        )}

        {loading ? (
          <div className="py-12 flex items-center justify-center text-on-surface-variant gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>جاري تحميل سجل العملاء...</span>
          </div>
        ) : customers.length === 0 ? (
          <div className="py-12 text-center text-sm text-on-surface-variant">
            لا توجد سجلات عملاء مطابقة للبحث الحالي. سيمتلئ هذا السجل تلقائياً عند كل عملية شراء أو حجز أو اشتراك بريدي.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-right text-sm">
              <thead className="border-b border-outline-variant/30 text-xs text-on-surface-variant">
                <tr>
                  <th className="py-3 px-3">العميل</th>
                  <th className="py-3 px-3">الإنفاق (LTV)</th>
                  <th className="py-3 px-3">الطلبات / الحجوزات</th>
                  <th className="py-3 px-3">الوسوم (Tags)</th>
                  <th className="py-3 px-3">آخر تفاعل</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-outline-variant/20">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-surface/40">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-on-surface">{c.name || "عميل بدون اسم"}</div>
                      <div className="flex items-center gap-3 text-xs text-on-surface-variant mt-0.5">
                        <span className="inline-flex items-center gap-1" dir="ltr">
                          <Mail className="w-3 h-3" /> {c.email}
                        </span>
                        {c.phone && (
                          <span className="inline-flex items-center gap-1" dir="ltr">
                            <Phone className="w-3 h-3" /> {c.phone}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-bold text-emerald-400 font-mono">
                      {c.totalSpent.toFixed(2)} SAR
                    </td>
                    <td className="py-3 px-3 text-xs text-on-surface-variant">
                      {c.ordersCount} طلبات • {c.bookingsCount} حجوزات
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap items-center gap-1.5">
                        {c.tags.map((tag) => (
                          <button
                            key={tag}
                            type="button"
                            onClick={() => void handleRemoveTag(c, tag)}
                            title="انقر لإزالة الوسم"
                            className="px-2 py-0.5 rounded-lg bg-primary/15 text-primary text-[11px] font-semibold hover:bg-rose-500/15 hover:text-rose-400 transition"
                          >
                            {tag} ×
                          </button>
                        ))}
                        {editingId === c.id ? (
                          <div className="inline-flex items-center gap-1">
                            <input
                              type="text"
                              value={newTagInput}
                              onChange={(e) => setNewTagInput(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  void handleAddTag(c);
                                }
                              }}
                              placeholder="وسم..."
                              className="w-20 px-2 py-0.5 text-xs rounded-lg bg-surface border border-primary/50"
                            />
                            <button
                              type="button"
                              disabled={updatingCustomerId === c.id}
                              onClick={() => void handleAddTag(c)}
                              className="px-2 py-0.5 rounded-lg bg-primary text-on-primary text-[11px] disabled:opacity-50"
                            >
                              حفظ
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(c.id);
                              setNewTagInput("");
                            }}
                            className="px-2 py-0.5 rounded-lg border border-dashed border-outline-variant/60 text-[11px] text-on-surface-variant hover:border-primary"
                          >
                            + وسم
                          </button>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3 text-xs text-on-surface-variant">
                      {new Date(c.lastInteractionAt).toLocaleDateString("ar-SA")}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
