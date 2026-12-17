"use client";

import React from "react";
import { Loader2 } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { CrmSummaryGrid } from "./CrmSummaryGrid";
import { CrmCustomersTable } from "./CrmCustomersTable";
import { CrmToolbar, exportCrmCustomersCsv } from "./CrmToolbar";
import { useAudienceCrm } from "../hooks/useAudienceCrm";

export function AudienceCrmStudio() {
  const { t, direction } = useTranslation();
  const {
    customers,
    summary,
    query,
    setQuery,
    tagFilter,
    setTagFilter,
    loading,
    error,
    editingId,
    setEditingId,
    updatingCustomerId,
    newTagInput,
    setNewTagInput,
    handleAddTag,
    handleRemoveTag,
  } = useAudienceCrm();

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
            baseCurrencyCode={summary.baseCurrency}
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
