"use client";

import React from "react";
import { Search, Download } from "lucide-react";
import { useTranslation } from "@/shared/i18n";
import { escapeCsvCell } from "@/shared/utils/csv";
import type { AudienceCustomerDTO } from "../types/crm.types";

/** Trigger UTF-8 BOM CSV file download for filtered CRM customer rows. */
export function exportCrmCustomersCsv(
  customers: AudienceCustomerDTO[],
  t: (key: string) => string
) {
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
}

/** Search input, preset tag pills, and CSV export bar for Audience CRM. */
export function CrmToolbar({
  query,
  tagFilter,
  canExport,
  onQueryChange,
  onTagFilterChange,
  onExportCsv,
}: {
  query: string;
  tagFilter: string;
  canExport: boolean;
  onQueryChange: (val: string) => void;
  onTagFilterChange: (val: string) => void;
  onExportCsv: () => void;
}) {
  const { t } = useTranslation();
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
    <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
      <div className="relative flex-1 max-w-md">
        <Search className="w-4 h-4 text-on-surface-variant absolute start-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={query}
          onChange={(e) => onQueryChange(e.target.value)}
          placeholder={t("crm.searchPlaceholder")}
          className="w-full ps-9 pe-4 py-2 rounded-xl bg-surface border border-outline-variant/40 text-sm text-on-surface focus:outline-none focus:border-primary"
        />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {presetTags.map((tag) => (
          <button
            key={tag.value || "all"}
            type="button"
            onClick={() => onTagFilterChange(tag.value)}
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
          onClick={onExportCsv}
          disabled={!canExport}
          className="px-3 py-1.5 rounded-xl bg-surface-container border border-outline-variant/40 text-xs font-bold text-on-surface hover:border-primary/40 disabled:opacity-40 inline-flex items-center gap-1.5 cursor-pointer"
        >
          <Download className="w-3.5 h-3.5 text-primary" />
          <span>{t("crm.exportCsv")}</span>
        </button>
      </div>
    </div>
  );
}
