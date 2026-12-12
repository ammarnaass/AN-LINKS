"use client";

import React, { useCallback, useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import type { AudienceCustomerDTO, CrmSummaryStats } from "../types/crm.types";
import { CrmSummaryGrid } from "./CrmSummaryGrid";
import { CrmCustomersTable } from "./CrmCustomersTable";
import { CrmToolbar, exportCrmCustomersCsv } from "./CrmToolbar";
import { fetchCrmCustomers, updateCustomerTags } from "../services/crm.client";

export function AudienceCrmStudio() {
  const { t, direction } = useTranslation();
  const [customers, setCustomers] = useState<AudienceCustomerDTO[]>([]);
  const [summary, setSummary] = useState<CrmSummaryStats>({ totalCustomers: 0, vipCount: 0, totalLtv: 0, repeatBuyers: 0 });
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
      const { ok, data } = await fetchCrmCustomers(query, tagFilter);
      if (ok && data.success) {
        setCustomers(data.customers || []);
        if (data.summary) setSummary(data.summary);
      } else {
        setError(data.error || t("crm.loadFailed"));
      }
    } catch {
      setError(t("crm.loadNetworkError"));
    } finally {
      setLoading(false);
    }
  }, [query, tagFilter, t]);

  useEffect(() => {
    const timer = setTimeout(() => void fetchCustomers(), 200);
    return () => clearTimeout(timer);
  }, [fetchCustomers]);

  async function applyTagMutation(customer: AudienceCustomerDTO, nextTags: string[], clearEdit: boolean, fallbackKey: string, netKey: string) {
    if (updatingCustomerId === customer.id) return;
    setError(null);
    setUpdatingCustomerId(customer.id);
    try {
      const { ok, data } = await updateCustomerTags(customer.id, nextTags);
      if (ok && data.success !== false) {
        setCustomers((prev) => prev.map((c) => (c.id === customer.id ? { ...c, tags: nextTags } : c)));
        if (clearEdit) {
          setNewTagInput("");
          setEditingId(null);
        }
      } else {
        setError(data.error || t(fallbackKey));
      }
    } catch {
      setError(t(netKey));
    } finally {
      setUpdatingCustomerId(null);
    }
  }

  async function handleAddTag(customer: AudienceCustomerDTO) {
    const clean = newTagInput.trim().slice(0, 40);
    if (!clean) return;
    const nextTags = Array.from(new Set([...customer.tags, clean])).slice(0, 20);
    await applyTagMutation(customer, nextTags, true, "crm.addTagFailed", "crm.addTagNetworkError");
  }

  async function handleRemoveTag(customer: AudienceCustomerDTO, tagToRemove: string) {
    const nextTags = customer.tags.filter((tag) => tag !== tagToRemove);
    await applyTagMutation(customer, nextTags, false, "crm.removeTagFailed", "crm.removeTagNetworkError");
  }

  return (
    <div className="space-y-6" dir={direction}>
      <CrmSummaryGrid summary={summary} />

      <div className="rounded-2xl bg-surface-container-low border border-outline-variant/30 p-5 space-y-4">
        <CrmToolbar
          query={query}
          tagFilter={tagFilter}
          canExport={customers.length > 0}
          onQueryChange={setQuery}
          onTagFilterChange={setTagFilter}
          onExportCsv={() => exportCrmCustomersCsv(customers, t)}
        />

        {error && <div className="p-3 rounded-xl bg-error/10 border border-error/30 text-error text-xs font-bold">{error}</div>}

        {loading ? (
          <div className="py-12 flex items-center justify-center text-on-surface-variant gap-2 text-sm">
            <Loader2 className="w-4 h-4 animate-spin" />
            <span>{t("crm.loadingCustomers")}</span>
          </div>
        ) : customers.length === 0 ? (
          <div className="py-12 text-center text-sm text-on-surface-variant">{t("crm.emptyCustomers")}</div>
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
