"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Search, Loader2, Download } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { AudienceCustomerDTO, CrmSummaryStats } from "../types/crm.types";
import { escapeCsvCell } from "@/shared/utils/csv";
import { CrmSummaryGrid } from "./CrmSummaryGrid";
import { CrmCustomersTable } from "./CrmCustomersTable";

export function AudienceCrmStudio() {
  const { t, direction } = useTranslation();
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
        setError(data?.error || t("crm.loadFailed"));
      }
    } catch {
      setError(t("crm.loadNetworkError"));
    } finally {
      setLoading(false);
    }
  }, [query, tagFilter, t]);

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
        setError(d?.error || t("crm.addTagFailed"));
      }
    } catch {
      setError(t("crm.addTagNetworkError"));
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
        setError(d?.error || t("crm.removeTagFailed"));
      }
    } catch {
      setError(t("crm.removeTagNetworkError"));
    } finally {
      setUpdatingCustomerId(null);
    }
  }

  const handleExportCsv = () => {
    if (customers.length === 0) return;
    const header = [
      t("crm.csvName"),
      t("crm.csvEmail"),
      t("crm.csvPhone"),
      t("crm.csvSpent"),
      t("crm.csvOrders"),
      t("crm.csvBookings"),
      t("crm.csvTags"),
    ];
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

  const presetTags = [
    { value: "", label: t("crm.filterAll") },
    { value: "مشتري-منتج", label: t("crm.tagProductBuyer") },
    { value: "طالب-دورة", label: t("crm.tagCourseStudent") },
    { value: "حجز-موعد", label: t("crm.tagAppointment") },
    { value: "مشترك-نشرة", label: t("crm.tagNewsletter") },
    { value: "راعي-تجاري", label: t("crm.tagSponsor") },
    { value: "VIP", label: t("crm.tagVip") },
  ];

  return (
    <div className="space-y-6" dir={direction}>
      <CrmSummaryGrid summary={summary} />

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5 space-y-4">
        <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
          <div className="relative flex-1 max-w-md">
            <Search className="w-4 h-4 text-on-surface-variant absolute start-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("crm.searchPlaceholder")}
              className="w-full ps-9 pe-4 py-2 rounded-xl bg-surface border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {presetTags.map((tag) => (
              <button
                key={tag.value || "all"}
                type="button"
                onClick={() => setTagFilter(tag.value)}
                className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                  tagFilter === tag.value
                    ? "bg-primary text-on-primary"
                    : "bg-surface text-on-surface-variant border border-outline-variant/40 hover:border-primary/40"
                }`}
              >
                {tag.label}
              </button>
            ))}
            <button
              type="button"
              onClick={handleExportCsv}
              disabled={customers.length === 0}
              className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-bold text-on-surface hover:border-primary/40 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5 text-primary" />
              <span>{t("crm.exportCsv")}</span>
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
            <span>{t("crm.loadingCustomers")}</span>
          </div>
        ) : customers.length === 0 ? (
          <div className="py-12 text-center text-sm text-on-surface-variant">
            {t("crm.emptyCustomers")}
          </div>
        ) : (
          <CrmCustomersTable
            customers={customers}
            editingId={editingId}
            updatingCustomerId={updatingCustomerId}
            newTagInput={newTagInput}
            onStartEdit={(id) => {
              setEditingId(id);
              setNewTagInput("");
            }}
            onNewTagChange={setNewTagInput}
            onAddTag={(c) => void handleAddTag(c)}
            onRemoveTag={(c, tag) => void handleRemoveTag(c, tag)}
          />
        )}
      </div>
    </div>
  );
}
